import type {
  CardEdition,
  CraftRecipeId,
  DreamRosterFormat,
  DreamRosterSlotKey,
  Era,
  PersonalImprintTag,
  Rarity,
  Region,
  Role,
  SanitizeSaveErrorCode,
  StatKey,
  StopReasonCode,
  UrPoolPolicy,
} from "@ow-pro-cards/core";

// ============================================================================
// Core Locale Constants & Storage Contract
// ============================================================================

export const SUPPORTED_LOCALES = ["zh", "en", "es"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** Dedicated localStorage key (zero cookies, survives resetLocalSave). */
export const LOCALE_STORAGE_KEY = "ow_pro_cards_locale_v1" as const;

export type StorageWarningCode =
  | "unsupported"
  | "restricted"
  | "quota"
  | "write_blocked";

// ============================================================================
// Locked Sidecar Data Schemas (Shared with data-en, data-es & build/verify)
// ============================================================================

export interface CatalogI18nCardOverlay {
  honors?: string[];
  scoutNote?: string;
}

export interface CatalogI18nSynergyOverlay {
  name: string;
  description: string;
}

/** Sidecar loaded from `/data/catalog-i18n-${locale}-v1.json` for `en` & `es`. */
export interface CatalogI18nV1 {
  schemaVersion: 1;
  locale: "en" | "es";
  cards: Record<string, CatalogI18nCardOverlay>;
  synergies: Record<string, CatalogI18nSynergyOverlay>;
}

export interface FoliosI18nFolioOverlay {
  title: string;
  subtitle: string;
  slotLabels: string[];
  curatorEssay: string;
}

/** Sidecar loaded from `/data/folios-i18n-${locale}-v1.json` for `en` & `es`. */
export interface FoliosI18nV1 {
  schemaVersion: 1;
  locale: "en" | "es";
  folios: Record<string, FoliosI18nFolioOverlay>;
}

// ============================================================================
// Canonical Language-Agnostic `data-testid` Contract (Gate B Playwright SSOT)
// ============================================================================

export const TEST_IDS = {
  // Bottom Navigation (App.svelte)
  navPacks: "nav-packs",
  navSupply: "nav-supply",
  navBinder: "nav-binder",
  navHonors: "nav-honors",

  // TopBar (TopBar.svelte)
  topbarLevel: "topbar-level",
  topbarXpBar: "topbar-xp-bar",
  langSwitchZh: "lang-switch-zh",
  langSwitchEn: "lang-switch-en",
  langSwitchEs: "lang-switch-es",
  langCycleMobile: "lang-cycle-mobile",
  topbarAudio: "topbar-audio",
  topbarRates: "topbar-rates",
  topbarSettings: "topbar-settings",

  // PackStage (PackStage.svelte)
  packOpenOne: "pack-open-one",
  packOpenMulti: "pack-open-multi",
  packFlipToggle: "pack-flip-toggle",
  packOpenRates: "pack-open-rates",
  packStartBlitz: "pack-start-blitz",
  packStartUltDraft: "pack-start-ult-draft",

  // PackRevealAndLoops (PackRevealAndLoops.svelte)
  sealedCardBtn: "sealed-card-btn",
  revealNextBtn: "reveal-next-btn",
  revealSummaryBtn: "reveal-summary-btn",
  summaryOpenAgain: "summary-open-again",
  summaryReturn: "summary-return",
  blitzOption: "blitz-option",
  blitzExit: "blitz-exit",

  // BinderView (BinderView.svelte)
  binderTabFolios: "binder-tab-folios",
  binderTabCatalog: "binder-tab-catalog",
  binderTabRoster: "binder-tab-roster",
  binderCardTile: "binder-card-tile",

  // HonorsView (HonorsView.svelte)
  honorsTabMain: "honors-tab-main",
  honorsTabLab: "honors-tab-lab",

  // TelemetryInspectorBody (TelemetryInspectorBody.svelte)
  inspectorTabStream: "inspector-tab-stream",
  inspectorTabDebrief: "inspector-tab-debrief",
  inspectorTabPrivacy: "inspector-tab-privacy",
  /** Full testid per arm button: `${TEST_IDS.sandboxArmPrefix}${armId}` (e.g. `sandbox-arm-A_opaque`). */
  sandboxArmPrefix: "sandbox-arm-",

  // SaveModal (SaveModal.svelte)
  saveLangZh: "save-lang-zh",
  saveLangEn: "save-lang-en",
  saveLangEs: "save-lang-es",
} as const;

export type TestIdKey = keyof typeof TEST_IDS;

// ============================================================================
// Domain Key Unions (100% Parity With Catalog & Core)
// ============================================================================

export type SubRoleKey =
  | "Main Tank"
  | "Off Tank"
  | "Hitscan"
  | "Flex DPS"
  | "Main Support"
  | "Flex Support"
  | "Hyperflex";

export type HeroSlug =
  | "ana"
  | "ashe"
  | "baptiste"
  | "bastion"
  | "brigitte"
  | "cassidy"
  | "doomfist"
  | "dva"
  | "echo"
  | "freja"
  | "genji"
  | "hanzo"
  | "hazard"
  | "illari"
  | "junker-queen"
  | "junkrat"
  | "juno"
  | "kiriko"
  | "lucio"
  | "mauga"
  | "mei"
  | "mercy"
  | "moira"
  | "orisa"
  | "pharah"
  | "ramattra"
  | "reaper"
  | "reinhardt"
  | "roadhog"
  | "sigma"
  | "sojourn"
  | "soldier-76"
  | "sombra"
  | "symmetra"
  | "torbjorn"
  | "tracer"
  | "venture"
  | "widowmaker"
  | "winston"
  | "wrecking-ball"
  | "zarya"
  | "zenyatta";

export type NationalTeamCode =
  | "KOR"
  | "USA"
  | "KSA"
  | "CHN"
  | "CAN"
  | "FIN"
  | "SWE"
  | "FRA"
  | "GBR"
  | "JPN"
  | "AUS"
  | "THA";

export type KnownPackId =
  | "ow-core"
  | "ow-elite"
  | "region-kr"
  | "region-na"
  | "region-emea"
  | "region-cn"
  | "region-apac"
  | "role-tank"
  | "role-damage"
  | "role-support"
  | "era-apex"
  | "era-owl"
  | "era-owcs"
  | "era-owwc";

export type TrophyId =
  | "first_pack"
  | "first_ssr"
  | "first_ur"
  | "unlucky_12"
  | "unlucky_18"
  | "unlucky_24"
  | "lucky_streak_3"
  | "lucky_streak_5"
  | "double_gold_batch"
  | "collect_25"
  | "collect_100"
  | "roster_complete_5v5";

export type TelemetryFieldKey =
  | "schema_v"
  | "app_v"
  | "exp_v"
  | "sid"
  | "is_reset_sid"
  | "lab_override"
  | "exp_arms"
  | "ctx"
  | "t_rel_ms"
  | "inter_pull_ms"
  | "decision_inter_pull_ms"
  | "climax_hold_ms"
  | "all_dup_low"
  | "ssr_pity_before"
  | "ur_pity_before"
  | "end_trigger";

export interface PackLocaleCopy {
  /** Full pack title (e.g. "All-Star Core Pack"). */
  name: string;
  /** Short pack description shown in disclosures/tooltips. */
  description: string;
  /** <= 7-8 char dock tray label under mini packs (never sliced mid-word). */
  dockLabel: string;
  /** Large display stamp on Hero pack front (e.g. "CORE", "KOREA", "TANQUE"). */
  foilHero: string;
  /** Compact stamp on mini/shelf pack front (<= 5 chars, e.g. "CORE", "KR", "DMG"). */
  foilShort: string;
  /** Series code on tear band & spine (e.g. "S01 · CORE", "REG · KR"). */
  seriesCode: string;
  /** Tagline above foilHero (e.g. "Full Pool", "Slot 3 SR+"). */
  shortTag: string;
  /** <= 5 char sub-label on 82px shelf packs (replaces old `shortTag.slice(0, 4)`). */
  shelfCode: string;
}

// ============================================================================
// Synchronous Boot-Shell Fallback Subset (First Paint Before Async Chunk)
// ============================================================================

export interface BootMessages {
  htmlLang: string;
  title: string;
  description: string;
  brandMark: string;
  brandSub: string;
  langName: string;
  langShort: string;
  levelPrefix: string;
  loadingCatalog: string;
  reloadRetry: string;
  loadErrorFallback: string;
  navAriaLabel: string;
  navPacks: string;
  navSupply: string;
  navBinder: string;
  navHonors: string;
  settingsLabel: string;
  ratesSr: string;
}

// ============================================================================
// Complete Strictly Typed UI Dictionary (`locales/{zh,en,es}.ts` default export)
// ============================================================================

export interface UiMessages {
  meta: {
    htmlLang: string;
    title: string;
    description: string;
    brandMark: string;
    brandSub: string;
    brandFull: string;
    langName: string;
    langShort: string;
    levelPrefix: string;
    xpUnit: string;
    serialPrefix: string;
    minutesShort: (min: number) => string;
  };

  common: {
    close: string;
    cancel: string;
    confirm: string;
    dismiss: string;
    back: string;
    next: string;
    prevPage: string;
    nextPage: string;
    reset: string;
    filter: string;
    collapse: string;
    exit: string;
    on: string;
    off: string;
    retry: string;
    newBadge: string;
    dust: string;
    dustShort: string;
    prisms: string;
    prismShort: string;
    ultCharge: string;
  };

  domain: {
    rarities: Record<Rarity, string>;
    roles: Record<Role, { badge: string; full: string }>;
    subRoles: Record<SubRoleKey, { full: string; short: string }>;
    eras: Record<Era, string>;
    regions: Record<Region, string>;
    /** Optional localized country/region full names for non-compact prose, tooltips & search (zh requires 中国台湾 / 中国香港 / 中国澳门). */
    countries?: Readonly<Record<string, string>>;
    editions: Record<CardEdition, string>;
    /** `code` MUST be 2 CJK chars (zh) or <=3 Latin chars (en/es) to fit Star-Sea astrolabe & 32px back bars. */
    stats: Record<StatKey, { code: string; name: string; desc: string }>;
    /** Maps canonical persisted ZH imprint keys to localized display stamps (<=11 chars). */
    imprints: Record<PersonalImprintTag, string>;
    urPolicies: Record<UrPoolPolicy, { tag: string; shortTag: string; detail: string }>;
    heroes: Record<HeroSlug, string>;
    nationalTeams: Record<NationalTeamCode, string>;
    seasonTokens: {
      career: string;
      origin: string;
      stockholm: string;
      tokyo: string;
    };
    packs: Record<KnownPackId, PackLocaleCopy>;
    recipes: Record<CraftRecipeId, string>;
    trophies: Record<TrophyId, { name: string; description: string }>;
    rosterSlots: Record<DreamRosterSlotKey, string>;
    defaultRosterName: string;
  };

  app: {
    navAriaLabel: string;
    nav: {
      packs: { label: string; srSuffix: string };
      supply: { label: string; srSuffix: string };
      binder: { label: string; srSuffix: string };
      honors: { label: string; srSuffix: string };
    };
    loadingCatalog: string;
    loadingSupply: string;
    loadingBinder: string;
    loadingHonors: string;
    loadErrorFallback: string;
    loadErrorDetail: (detail: string) => string;
    reloadRetry: string;
    attributionFooter: string;
    storageWarnings: Record<StorageWarningCode, string>;
  };

  topBar: {
    levelTitle: (level: number, xp: number, xpNeeded: number) => string;
    levelSr: (xp: number, xpNeeded: number) => string;
    subtitlePrefix: string;
    subtitleStats: (catalogCount: number, openedPacks: number) => string;
    muteAria: string;
    unmuteAria: string;
    audioTitle: string;
    ratesTitle: string;
    ratesSr: string;
    settingsTitle: string;
    settingsLabel: string;
    settingsSrSuffix: string;
    langGroupAria: string;
    langCycleAria: (currentLangName: string, nextLangName: string) => string;
    langSwitchToAria: (langName: string) => string;
  };

  packFoil: {
    /** <= 7 chars (e.g. "撕开 ▸", "TEAR ▸", "RASGAR ▸"). */
    tearLabel: string;
    cardsPill: (count: number) => string;
  };

  packStage: {
    milestoneAria: (milestone: number) => string;
    milestonePrompt: (openedPacks: number) => string;
    milestoneContinue: string;
    milestoneClosure: string;
    tearSliderAria: (packName: string) => string;
    tapOpenSr: (packName: string) => string;
    poolSizeLabel: (count: number) => string;
    /**
     * CRITICAL Exp 2 A_opaque firewall: MUST NOT contain soft-pity / live-rate /
     * countdown strings (`实时率`, `软保底`, `live rate`, `soft pity`, `tasa en vivo`, `garantía suave`).
     */
    opaquePityNotice: string;
    pitySsrCountdownLabel: string;
    pitySsrCountUpLabel: string;
    pityUrCountdownLabel: string;
    pityUrCountUpLabel: string;
    pityRemaining: (n: number) => string;
    pityFrozen: string;
    softPityActive: string;
    viewFullRates: string;
    flipToFrontAria: string;
    flipToBackAria: string;
    flipToFrontTitle: string;
    flipToBackTitle: string;
    openOne: string;
    openMulti: string;
    openTen: string;
    ultDraftCta: string;
    ultDraftReadyCta: string;
    packTrayAria: string;
    dockPackSr: (packName: string, count: number) => string;
    emptyRegionAria: string;
    emptyBadge: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyGoSupply: string;
    emptyStartBlitz: string;
    emptyViewHighlight: string;
  };

  reveal: {
    sealedArchiveHeader: string;
    sealedSubBrand: string;
    ultDraftTitle: string;
    ultDraftSubtitle: string;
    ultDraftDefer: string;
    ultDraftPick: (handle: string) => string;
    blitzTiers: Record<"gold" | "master" | "free_practice", { badge: string; desc: string }>;
    blitzQuestionProgress: (step: number, total: number) => string;
    blitzTitle: string;
    blitzClue2Pending: string;
    blitzClue2Reveal: string;
    blitzClue3Pending: string;
    blitzClue3Reveal: string;
    blitzSnipeCorrect: string;
    blitzCorrect: string;
    blitzWrong: (handle: string) => string;
    blitzWishlisted: string;
    blitzAddWishlist: string;
    blitzNextQuestion: string;
    blitzFinish: string;
    blitzRedactionToken: string;
    blitzFallbackRedactedNote: (args: {
      era: Era;
      seasonLabel: string;
      subRole: string;
      heroes: string;
    }) => string;
    blitzFallbackFullNote: (args: {
      handle: string;
      era: Era;
      seasonLabel: string;
      teamName: string;
      subRole: string;
      heroes: string;
    }) => string;
    revealProgressAria: (pos: number, total: number) => string;
    pityStarterBadge: string;
    pityTriggeredBadge: string;
    prismGainBadge: (n: number) => string;
    dustGainBadge: (n: number) => string;
    overloadMaskLabel: string;
    overloadSurgeLabel: string;
    /** MUST remain 100% anonymous (zero rarity / tier / signal spoiler text!). */
    sealedCardAria: (pos: number) => string;
    stampImprintBtn: string;
    quickSlotRosterBtn: string;
    folioCompleteCta: string;
    revealNow: string;
    flipCard: string;
    nextCard: string;
    continueAction: string;
    nextPack: string;
    viewSummary: string;
    collectAndReturn: string;
    launchUltDraft: string;
    allDupLedgerTitle: (cards: number, dust: number) => string;
    openAgainCount: (count: number) => string;
    openAgainWithRemaining: (count: number, remaining: number) => string;
    summaryHeader: (packName: string, cardsDrawn: number) => string;
    summaryNewLabel: string;
    returnToStage: string;
    returnToStageWithCount: (remaining: number) => string;
    goldenTitle: (sessionPacks: number) => string;
    goldenFootprint: (eras: number, regions: number) => string;
    goToSupply: string;
    blitzEarnPacks: string;
    ultSetFit: {
      folioComplete: (title: string) => string;
      rosterEmptySlot: (format: DreamRosterFormat, ovr: number) => string;
      rosterUpgrade: (format: DreamRosterFormat, gain: number) => string;
      wishlist: string;
      newCard: string;
      dupUr: (dust: number) => string;
      dupDust: (dust: number) => string;
    };
  };

  card: {
    astrolabeGroupAria: (handle: string) => string;
    astrolabePolygonAria: (handle: string) => string;
    /** Compact badge on mobile CardThumbCompact (<640px, keep ultra-short!). */
    ownedThumb: (count: number) => string;
    unownedThumb: string;
    ownedDetail: (count: number) => string;
    unownedDetail: string;
    favAddAria: (handle: string) => string;
    favRemoveAria: (handle: string) => string;
    favLabel: string;
    favedLabel: string;
    sixAxisHeader: string;
    backFallbackScoutNote: (args: {
      handle: string;
      teamName: string;
      seasonLabel: string;
      subRole: string;
      heroes: string;
    }) => string;
    rankTopPct: (rank: number, topPct: string) => string;
    statPercentile: (pct: number) => string;
    flipCard: string;
    flipToFrontAria: string;
    flipToBackAria: string;
    inspectDetail: string;
    wikiLinkLabel: string;
    wikiLinkAria: (handle: string) => string;
    wishlistAdded: string;
    wishlistAdd: string;
    imprintSectionTitle: string;
    bestPackFoundIn: (packName: string, poolSize: number, chancePct: number) => string;
    switchToBestPack: string;
    scoutNoteTitle: string;
    honorsTitle: string;
    ratingCurated: string;
    ratingAlgorithmic: string;
    liquipediaProfile: string;
  };

  modal: {
    closeAria: string;
  };

  supply: {
    title: string;
    subtitle: (maxStacks: number) => string;
    restedBadge: string;
    restedCount: (packs: number, max: number) => string;
    restedHasPacksDesc: string;
    restedEmptyDesc: (maxStacks: number, restedMax: number) => string;
    restedSelectSr: string;
    restedClaimBtn: string;
    voucherTitle: (count: number) => string;
    voucherDesc: string;
    voucherSelectSr: string;
    voucherRedeemBtn: string;
    shelfTitle: string;
    activeTicketsLabel: string;
    nextTicketEta: (countdown: string) => string;
    ticketsFullStatus: string;
    pickedFreeCount: (picked: number, max: number) => string;
    refreshKeepPin: string;
    refreshShelf: string;
    unlockNotice: (level: number) => string;
    backToStage: string;
    slotStock: (slotNum: number, owned: number) => string;
    pinLabel: string;
    pinnedLabel: string;
    pinAria: (slotNum: number) => string;
    unpinAria: (slotNum: number) => string;
    pinTitle: string;
    capSsrBadge: string;
    claimedBadge: string;
    pickFirstFree: string;
    pickSecondFree: string;
    pickThirdExtra: (cost: number) => string;
    waitTicketHint: string;
    needRefreshHint: string;
    justPickedBanner: (packName: string, stock: number) => string;
    openJustPickedCta: (stock: number) => string;
    forgeTitle: string;
    forgeDesc: string;
    requiresLevel: (lv: number) => string;
    selectThemePackSr: string;
    craftBtn: string;
    allUrOwned: string;
    selectUrSr: string;
    forgeUrBtn: string;
    craftWithDust: (cost: number) => string;
    insufficientDustBtn: (cost: number) => string;
    shelfHints: {
      fallback: string;
      wishlist: (handle: string) => string;
      folioGap: (owned: number, total: number, title: string) => string;
      rosterGap: (roleFull: string) => string;
      unownedRate: (pct: number, unowned: number, total: number) => string;
    };
  };

  binder: {
    tabFolios: (sealed: number, total: number) => string;
    tabCatalog: (owned: number, total: number) => string;
    tabRoster: (format: DreamRosterFormat) => string;
    completionRateLabel: string;
    foliosHeading: string;
    foliosDesc: string;
    folioFilterAll: (total: number) => string;
    folioFilterDynasty: string;
    folioFilterMatrix: string;
    folioFilterSealed: (sealed: number) => string;
    foliosLoading: string;
    folioKindDynasty: string;
    folioKindMatrix: string;
    folioMissingHint: (missing: number) => string;
    folioSealedBadge: string;
    folioSealCta: string;
    folioBookmarked: string;
    folioBookmark: string;
    folioSlotFallback: (num: number) => string;
    folioUnownedSlot: (rarity: Rarity) => string;
    curatorEssayLabel: string;
    folioPagination: (page: number, totalPages: number, count: number) => string;
    searchSrLabel: string;
    searchPlaceholder: string;
    synergyFilterBanner: (name: string) => string;
    clearSynergyFilter: string;
    filterEra: string;
    allEras: string;
    filterRegion: string;
    allRegions: string;
    filterRole: string;
    allRoles: string;
    filterRarity: string;
    allRarities: string;
    filterOwned: string;
    ownedAll: string;
    ownedOnly: string;
    unownedOnly: string;
    favOnly: string;
    wishOnly: (count: number) => string;
    sortLabel: string;
    sortOvr: string;
    sortRarity: string;
    sortEra: string;
    matchSummary: (total: number, pageSize: number, page: number, totalPages: number) => string;
    noMatches: string;
    rosterLockedNotice: (openedPacks: number) => string;
    rosterLockedCta: string;
    rosterTitle5v5: string;
    rosterTitle6v6: string;
    rosterSubtitle: string;
    rosterSlotted: (filled: number, required: number) => string;
    rosterCompleteBadge: string;
    reactionsTitle: (count: number) => string;
    reactionsEmptyHint: string;
    removeSlotBtn: string;
    pickSlotPrompt: (roleFull: string) => string;
    coachDispatchHeader: string;
    slotPickerTitle: (slotLabel: string, count: number) => string;
    slotPickerEmpty: (roleFull: string) => string;
    reactions: {
      dynasty: (name: string, count: number, fromBond: boolean) => { label: string; detail: string };
      national: (country: string, count: number) => { label: string; detail: string };
      region: (region: Region) => { label: string; detail: string };
      eraResonance: (era: Era) => { label: string; detail: string };
      decadeSpan: () => { label: string; detail: string };
      supportPair: () => { label: string; detail: string };
      tankPair: () => { label: string; detail: string };
    };
    coachBrief: {
      empty: {
        headline: string;
        subline: string;
        commentary: string;
        eraSpanLabel: string;
      };
      eraSpanAllFour: string;
      eraSpanMulti: (erasJoined: string, years: number) => string;
      eraSpanSingle: (era: Era) => string;
      headlineDecade: (anchorHandle: string) => string;
      headlineDynasty: (reactionLabel: string) => string;
      headlineCrossEraSupport: (h1: string, h2: string) => string;
      headlineAnchor: (anchorHandle: string, format: DreamRosterFormat) => string;
      subline: (args: {
        filled: number;
        required: number;
        avgOvr: number;
        reactions: number;
        regionsJoined: string;
      }) => string;
      segDynasty: (reactionLabel: string) => string;
      segCrossEraSupport: (era1: Era, h1: string, era2: Era, h2: string) => string;
      segMultiRegion: (count: number, regionsJoined: string) => string;
      segSingleEra: (era: Era) => string;
      segAnchorFallback: (handle: string, ovr: number, teamCode: string) => string;
    };
  };

  honors: {
    tabHonors: (unlocked: number, total: number) => string;
    tabLab: string;
    totalSummary: (packs: number, cards: number) => string;
    labHeading: string;
    labSubtitle: string;
    trophiesHeading: string;
    trophiesSubtitle: string;
    trophyUnlocked: string;
    trophyLocked: string;
    maxNoSrStreak: (n: number) => string;
    maxLuckStreak: (n: number) => string;
    synergiesHeading: (count: number) => string;
    synergyProgress: (owned: number, min: number, complete: boolean) => string;
    viewSynergyInBinder: (count: number) => string;
  };

  rates: {
    title: string;
    subtitle: string;
    selectPackLabel: string;
    poolHeader: (packName: string, totalCards: number) => string;
    liveRatesBanner: (ssrPct: string, urPct: string) => string;
    colRarity: string;
    colInPool: string;
    colPerCard: string;
    colSlot12: string;
    colSlot3: string;
    colPerPack: string;
    inPoolCount: (n: number) => string;
    rulesHeading: string;
    ruleSrLabel: string;
    ruleSrBody: (hardMinusOne: number, hard: number) => string;
    ruleSsrLabel: string;
    ruleSsrBody: (
      relayPity: number,
      relayDust: number,
      softStart: number,
      hard: number,
    ) => string;
    ruleUrLabel: string;
    ruleUrBody: (softStart: number, hard: number) => string;
    ruleDupLabel: string;
    ruleDupBody: string;
    ruleHonestyLabel: string;
    ruleHonestyBody: string;
  };

  save: {
    title: string;
    subtitle: string;
    languageHeading: string;
    languageHint: string;
    audioPacingHeading: string;
    volumeLabel: string;
    mutedLabel: string;
    volumeHint: string;
    fastModeTitle: string;
    fastModeDesc: string;
    slowRollTitle: string;
    slowRollDesc: string;
    smartSuspenseTitle: string;
    smartSuspenseDesc: string;
    gyroTitle: string;
    gyroDesc: string;
    reducedMotionTitle: string;
    reducedMotionDesc: string;
    rmFollowSystem: string;
    rmForceReduced: string;
    rmStandard: string;
    exportHeading: string;
    exportStats: (level: number, packs: number, cards: number, sealed: number) => string;
    copyJsonBtn: string;
    downloadJsonBtn: string;
    showPlaintextBtn: string;
    hidePlaintextBtn: string;
    copySuccess: string;
    copyFallback: string;
    readonlyPlaintextLabel: string;
    importHeading: string;
    importDesc: string;
    chooseFileBtn: string;
    pasteJsonLabel: string;
    validateImportBtn: string;
    importEmptyPrompt: string;
    resetHeading: string;
    resetDesc: string;
    resetBtn: string;
    confirmResetBtn: string;
    aboutHeading: string;
    aboutPrivacyPrefix: string;
    aboutGithubLink: string;
    aboutPrivacySuffix: string;
    aboutDisclaimerPrefix: string;
    aboutLiquipediaLink: string;
    aboutDisclaimerSuffix: string;
    shortcutsHint: string;
  };

  inspector: {
    modalTitle: string;
    modalSubtitle: string;
    badgeThirdParty: string;
    badgeCookies: string;
    badgeLocalTelemetry: string;
    badgeSessionStatus: (mode: "dry_run" | "enabled" | "disabled") => string;
    tablistAria: string;
    tabStream: (count: number) => string;
    tabDebriefUnlocked: string;
    tabDebriefLocked: (opened: number, threshold: number) => string;
    tabPrivacy: string;
    dryRunBannerTitle: string;
    dryRunBannerDesc: string;
    selfTestBtn: string;
    selfTestSending: string;
    selfTestOk: (status: number) => string;
    selfTestErr: (status: number) => string;
    sidLabel: string;
    queueAndLayersLabel: (layerCount: number) => string;
    queuedEventsLabel: string;
    labOverrideExcluded: string;
    recentBatchesTitle: string;
    flushNowBtn: (queued: number) => string;
    noBatchesNotice: string;
    batchSummary: (status: string, httpStatus: number | undefined, eventCount: number) => string;
    fieldDocsSummary: string;
    fieldAnnotations: Record<TelemetryFieldKey, string>;
    debriefLockedTitle: (threshold: number) => string;
    debriefLockedDesc: (opened: number) => string;
    debriefUnlockEarlyBtn: string;
    chapter1Title: string;
    domain1Title: string;
    domain1Desc: string;
    domain2Title: string;
    domain2Desc: string;
    domain3Title: string;
    domain3Desc: string;
    dim1Title: string;
    archetypes: Record<"ritualist" | "balanced" | "efficiency_hunter", string>;
    dim1Stats: (dragPct: number, fastSkipPct: number, medianSec: string | null) => string;
    dim2Title: string;
    dim2Trend: (speedup: boolean, absPct: number) => string;
    dim2Stats: (baseSec: string, nearSec: string, halfShiftPct: number | null) => string;
    dim2Collecting: string;
    dim2CollectingDesc: string;
    dim2SaturationWarn: (skipPct: number) => string;
    dim3Title: string;
    personas: Record<"tactical_scout" | "craft_alchemist" | "sprint_opener" | "zen_collector", string>;
    dim3Stats: (blitz: number, craftSupply: number, multiPull: number) => string;
    dim4Title: string;
    dim4ZScore: (zSigned: string, pct: number) => string;
    verdicts: Record<"lucky" | "within_expected" | "unlucky", string>;
    dim4Stats: (verdict: string, totalCards: number, ssrObs: number, ssrExp: number) => string;
    sandboxTitle: string;
    sandboxLayers: {
      framing: {
        title: string;
        subtitle: string;
        arms: Record<"A_opaque" | "B_count_up" | "C_countdown" | "D_dynamic_small_area", string>;
      };
      loop: {
        title: string;
        subtitle: string;
        arms: Record<"A_timer_gate" | "C_full_zero_deadtime", string>;
      };
    };
    surveyTitle: string;
    surveyRatingLabel: string;
    surveyStopReasonLabel: string;
    stopReasons: Record<StopReasonCode, string>;
    surveySubmitBtn: string;
    privacyToggleTitle: string;
    privacyGpcNotice: string;
    privacyToggleDesc: string;
    privacySwitchOn: string;
    privacySwitchOff: string;
    resetSidBtn: string;
    downloadTelemetryBtn: string;
    ethicsHeading: string;
    ethicsBullets: readonly { strong: string; text: string }[];
  };

  store: {
    navLocked: string;
    noPacksStock: string;
    noPacksEmpty: string;
    ssrRelayToast: (dust: number) => string;
    trophiesUnlockedToast: (count: number) => string;
    levelUpToast: (level: number) => string;
    ultDraftClaimed: (handle: string, rarity: Rarity, isNew: boolean) => string;
    cdrBlitz: (min: number) => string;
    cdrLoreRead: string;
    cdrFolioSeal: string;
    cdrRosterCascade: string;
    blitzDoneToast: (args: {
      correct: number;
      total: number;
      packs: number;
      ult: number;
      dust: number;
      cdrMin: number;
    }) => string;
    supplyPickToast: (packName: string) => string;
    supplyPinLocked: string;
    supplyPinUnlocked: string;
    restedClaimToast: (packName: string) => string;
    supplyRefreshPinned: string;
    supplyRefreshNormal: string;
    craftCardToast: (handle: string, rarity: Rarity) => string;
    craftPackToast: (packName: string) => string;
    voucherRedeemedToast: string;
    wishlistAddedToast: string;
    wishlistRemovedToast: string;
    imprintStampedToast: (label: string) => string;
    folioSealedToast: (title: string) => string;
    bookmarkSetToast: (label: string) => string;
    rosterAirdropToast: (handle: string, slot: DreamRosterSlotKey) => string;
    rosterTrophyToast: string;
    fastModeLockedToast: string;
    gyroDeniedToast: string;
    gyroUnsupportedToast: string;
    telemetryOnToast: string;
    telemetryOffToast: string;
    sidResetToast: string;
    sandboxSwitchedToast: (armId: string) => string;
    surveyDryRunToast: string;
    surveySubmittedToast: string;
    saveResetToast: string;
    importCatalogNotReady: string;
    importSuccess: (ignoredCount: number, clampedCount: number) => string;
    importRejected: (code: SanitizeSaveErrorCode) => string;
    errors: {
      supplyFailed: string;
      supplyPinFailed: string;
      restedFailed: string;
      supplyRefreshFailed: string;
      craftFailed: string;
      voucherFailed: string;
      folioIncomplete: string;
      insufficientDust: (need?: number) => string;
      insufficientPrisms: (need?: number) => string;
      requiresLevel: (minLevel: number) => string;
      allSsrOwned: string;
      urAlreadyOwned: string;
      noSupplyStacks: string;
      supplyLockedLv2: string;
      supplyRoundFull: string;
      supplyFinishFreePicks: string;
      supplySlotAlreadyClaimed: string;
      noRestedVouchers: string;
      noThemeVouchers: string;
    };
  };
}
