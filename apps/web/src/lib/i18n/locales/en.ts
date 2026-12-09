import type { UiMessages } from "../types.js";

function ordinal(n: number): string {
  const abs = Math.abs(Math.trunc(n));
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (abs % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

const messages: UiMessages = {
  meta: {
    htmlLang: "en",
    title: "OVERTIME · Overwatch Esports Card Archive",
    description:
      "336 pro player cards & 36 curated folios spanning a decade of Overwatch Esports (2016–2026). Free collector archive.",
    brandMark: "OVERTIME",
    brandSub: "",
    brandFull: "OVERTIME",
    langName: "English",
    langShort: "EN",
    levelPrefix: "Lv.",
    xpUnit: "XP",
    serialPrefix: "NO. ",
    minutesShort: (min) => `${min}m`,
  },

  common: {
    close: "Close",
    cancel: "Cancel",
    confirm: "Confirm",
    dismiss: "Got it",
    back: "Back",
    next: "Next",
    prevPage: "Prev",
    nextPage: "Next",
    reset: "Reset",
    filter: "Filters",
    collapse: "Hide",
    exit: "Exit",
    on: "On",
    off: "Off",
    retry: "Retry",
    newBadge: "NEW",
    dust: "Dust",
    dustShort: "Dust",
    prisms: "Prisms",
    prismShort: "Prism",
    ultCharge: "Ult Charge",
  },

  domain: {
    rarities: {
      N: "N · Common",
      R: "R · Rare",
      SR: "SR · Epic",
      SSR: "SSR · Legendary",
      UR: "UR · Hall of Fame",
    },
    roles: {
      TANK: { badge: "TANK", full: "Tank" },
      DAMAGE: { badge: "DMG", full: "Damage" },
      SUPPORT: { badge: "SUP", full: "Support" },
      FLEX: { badge: "FLEX", full: "Flex" },
    },
    subRoles: {
      "Main Tank": { full: "Main Tank", short: "Main Tank" },
      "Off Tank": { full: "Off Tank", short: "Off Tank" },
      Hitscan: { full: "Hitscan", short: "Hitscan" },
      "Flex DPS": { full: "Flex DPS", short: "Flex DPS" },
      "Main Support": { full: "Main Support", short: "Main Sup" },
      "Flex Support": { full: "Flex Support", short: "Flex Sup" },
      Hyperflex: { full: "Hyperflex", short: "Hyperflex" },
    },
    eras: {
      APEX: "APEX (2016–17)",
      OWL: "OWL (2018–23)",
      OWCS: "OWCS (2024–26)",
      OWWC: "OWWC World Cup",
    },
    regions: {
      KR: "KR · Korea",
      NA: "NA · North America",
      EMEA: "EMEA",
      CN: "CN · China",
      APAC: "APAC",
    },
    editions: {
      CAREER: "Career Archive",
      ORIGIN: "Origin",
      ROLE_STAR: "Role Star",
      ICON: "Icon",
      MVP: "Season MVP",
      CHAMPION: "Champion",
    },
    stats: {
      mec: {
        code: "MEC",
        name: "Mechanics",
        desc: "Raw aim ceiling, duel dominance, and clutch execution",
      },
      imp: {
        code: "IMP",
        name: "Impact",
        desc: "Fight-opening plays, clutch factor, and playoff takeover",
      },
      flx: {
        code: "FLX",
        name: "Hero Pool",
        desc: "Meta adaptability and tournament-ready hero breadth",
      },
      syn: {
        code: "SYN",
        name: "Synergy",
        desc: "Target focus, peel coordination, and team chemistry",
      },
      lon: {
        code: "LON",
        name: "Longevity",
        desc: "Sustained peak performance across seasons and eras",
      },
      ach: {
        code: "ACH",
        name: "Accolades",
        desc: "Championships, MVPs, Role Stars, and major LAN titles",
      },
    },
    imprints: {
      "\u7237\u9752\u56de": "CORE MEMORY",
      "\u64cd\u4f5c\u602a": "AIM GOD",
      "\u9006\u98ce\u6551\u4e3b": "CLUTCH",
      "\u610f\u96be\u5e73": "WHAT IF",
      "\u672c\u547d\u9009\u624b": "MY GOAT",
      "\u738b\u671d\u57fa\u77f3": "DYNASTY",
    },
    urPolicies: {
      full: {
        tag: "Full Theme UR Pool",
        shortTag: "Full UR",
        detail:
          "This theme pool holds 8+ Hall of Fame URs. Every UR pull comes 100% from this pool, including the 150-pull hard guarantee.",
      },
      fifty_fifty_standard: {
        tag: "50/50 Hybrid UR Pool",
        shortTag: "50/50 UR",
        detail:
          "This theme pool holds 3–7 URs. Standard UR pulls split 50% theme / 50% all-star pool, while the 150-pull hard guarantee locks 100% to this theme.",
      },
      cap_ssr: {
        tag: "SSR-Capped Pool (UR Pity Paused)",
        shortTag: "SSR Cap",
        detail:
          "This theme pool holds fewer than 3 URs, so UR odds shift directly into SSR. Your UR pity counter stays safely paused without resetting.",
      },
    },
    heroes: {
      ana: "Ana",
      ashe: "Ashe",
      baptiste: "Baptiste",
      bastion: "Bastion",
      brigitte: "Brigitte",
      cassidy: "Cassidy",
      doomfist: "Doomfist",
      dva: "D.Va",
      echo: "Echo",
      freja: "Freja",
      genji: "Genji",
      hanzo: "Hanzo",
      hazard: "Hazard",
      illari: "Illari",
      "junker-queen": "Junker Queen",
      junkrat: "Junkrat",
      juno: "Juno",
      kiriko: "Kiriko",
      lucio: "Lúcio",
      mauga: "Mauga",
      mei: "Mei",
      mercy: "Mercy",
      moira: "Moira",
      orisa: "Orisa",
      pharah: "Pharah",
      ramattra: "Ramattra",
      reaper: "Reaper",
      reinhardt: "Reinhardt",
      roadhog: "Roadhog",
      sigma: "Sigma",
      sojourn: "Sojourn",
      "soldier-76": "Soldier: 76",
      sombra: "Sombra",
      symmetra: "Symmetra",
      torbjorn: "Torbjörn",
      tracer: "Tracer",
      venture: "Venture",
      widowmaker: "Widowmaker",
      winston: "Winston",
      "wrecking-ball": "Wrecking Ball",
      zarya: "Zarya",
      zenyatta: "Zenyatta",
    },
    nationalTeams: {
      KOR: "Team South Korea",
      USA: "Team USA",
      KSA: "Team Saudi Arabia",
      CHN: "Team China",
      CAN: "Team Canada",
      FIN: "Team Finland",
      SWE: "Team Sweden",
      FRA: "Team France",
      GBR: "Team Great Britain",
      JPN: "Team Japan",
      AUS: "Team Australia",
      THA: "Team Thailand",
    },
    seasonTokens: {
      career: "Career",
      origin: "Origin",
      stockholm: "Stockholm",
      tokyo: "Tokyo",
    },
    packs: {
      "ow-core": {
        name: "All-Star Core Pack",
        description: "Complete all-era, all-region card pool with a boosted Slot 3 finale.",
        dockLabel: "Core",
        foilHero: "CORE",
        foilShort: "CORE",
        seriesCode: "S01 · CORE",
        shortTag: "Full Pool",
        shelfCode: "ALL",
      },
      "ow-elite": {
        name: "Elite Collector Pack",
        description:
          "Elevated hit rates with Slot 3 guaranteed SR+ (excluded from standard streak trophies).",
        dockLabel: "Elite",
        foilHero: "ELITE",
        foilShort: "ELITE",
        seriesCode: "S01 · ELITE",
        shortTag: "Slot 3 SR+",
        shelfCode: "SR+",
      },
      "region-kr": {
        name: "KR Region Pack",
        description: "Spotlight on Korean pros across APEX, OWL, OWCS, and OWWC.",
        dockLabel: "KR",
        foilHero: "KOREA",
        foilShort: "KR",
        seriesCode: "REG · KR",
        shortTag: "Korea",
        shelfCode: "KR",
      },
      "region-na": {
        name: "NA Region Pack",
        description: "Spotlight on North American and Pan-American pro rosters.",
        dockLabel: "NA",
        foilHero: "N. AMERICA",
        foilShort: "NA",
        seriesCode: "REG · NA",
        shortTag: "N. America",
        shelfCode: "NA",
      },
      "region-emea": {
        name: "EMEA Region Pack",
        description:
          "Spotlight on Europe, Middle East, and Africa pros including the Saudi golden generation.",
        dockLabel: "EMEA",
        foilHero: "EMEA",
        foilShort: "EMEA",
        seriesCode: "REG · EMEA",
        shortTag: "EMEA",
        shelfCode: "EMEA",
      },
      "region-cn": {
        name: "CN Region Pack",
        description: "Spotlight on Chinese pro contenders and national squad icons.",
        dockLabel: "CN",
        foilHero: "CHINA",
        foilShort: "CN",
        seriesCode: "REG · CN",
        shortTag: "China",
        shelfCode: "CN",
      },
      "region-apac": {
        name: "APAC Region Pack",
        description: "Spotlight on Japan, Australia, and Southeast Asia pros.",
        dockLabel: "APAC",
        foilHero: "APAC",
        foilShort: "APAC",
        seriesCode: "REG · APAC",
        shortTag: "APAC",
        shelfCode: "APAC",
      },
      "role-tank": {
        name: "Tank Role Pack",
        description: "Every player eligible for the Tank slot, including multi-role Flex stars.",
        dockLabel: "Tank",
        foilHero: "TANK",
        foilShort: "TANK",
        seriesCode: "ROLE · TANK",
        shortTag: "Tank Pool",
        shelfCode: "TANK",
      },
      "role-damage": {
        name: "Damage Role Pack",
        description: "Every player eligible for the Damage slot, including multi-role Flex stars.",
        dockLabel: "Damage",
        foilHero: "DAMAGE",
        foilShort: "DMG",
        seriesCode: "ROLE · DMG",
        shortTag: "Damage Pool",
        shelfCode: "DMG",
      },
      "role-support": {
        name: "Support Role Pack",
        description: "Every player eligible for the Support slot, including multi-role Flex stars.",
        dockLabel: "Support",
        foilHero: "SUPPORT",
        foilShort: "SUP",
        seriesCode: "ROLE · SUP",
        shortTag: "Support Pool",
        shelfCode: "SUP",
      },
      "era-apex": {
        name: "APEX Origin Era Pack",
        description: "Foundational legends from Korea's 2016–2017 APEX tournament era.",
        dockLabel: "APEX",
        foilHero: "APEX",
        foilShort: "APEX",
        seriesCode: "ERA · APEX",
        shortTag: "APEX Origin",
        shelfCode: "APEX",
      },
      "era-owl": {
        name: "OWL League Era Pack",
        description: "Franchise icons spanning six seasons of the Overwatch League (2018–2023).",
        dockLabel: "OWL",
        foilHero: "OWL",
        foilShort: "OWL",
        seriesCode: "ERA · OWL",
        shortTag: "OWL Era",
        shelfCode: "OWL",
      },
      "era-owcs": {
        name: "OWCS Champions Pack",
        description: "Modern contenders defining the 2024–2026 Champions Series.",
        dockLabel: "OWCS",
        foilHero: "OWCS",
        foilShort: "OWCS",
        seriesCode: "ERA · OWCS",
        shortTag: "OWCS Era",
        shelfCode: "OWCS",
      },
      "era-owwc": {
        name: "OWWC World Cup Pack",
        description: "National team standouts from Overwatch World Cup history.",
        dockLabel: "OWWC",
        foilHero: "OWWC",
        foilShort: "OWWC",
        seriesCode: "ERA · OWWC",
        shortTag: "World Cup",
        shelfCode: "OWWC",
      },
    },
    recipes: {
      "craft-core-pack": "Core Pack (3 Cards)",
      "craft-theme-pack": "Theme Pack of Choice (3 Cards)",
      "craft-elite-pack": "Elite Collector Pack (Slot 3 SR+)",
      "craft-unowned-ssr": "Guaranteed Unowned SSR",
      "recast-unowned-ur": "Prism Forge: Targeted Unowned UR",
    },
    trophies: {
      first_pack: {
        name: "First Rip",
        description: "Tear open your very first booster pack.",
      },
      first_ssr: {
        name: "Golden Legend",
        description: "Pull your first SSR or higher pro card.",
      },
      first_ur: {
        name: "Hall of Prism",
        description: "Pull your first Hall of Fame UR card.",
      },
      unlucky_12: {
        name: "Cold Streak",
        description: "12 standard pulls without SR+ (well below the 25-pull hard cap).",
      },
      unlucky_18: {
        name: "Drought Survivor",
        description: "18 consecutive standard pulls without SR+.",
      },
      unlucky_24: {
        name: "Pity Gatekeeper",
        description: "24 standard pulls without SR+, right on the doorstep of the 25th guarantee.",
      },
      lucky_streak_3: {
        name: "Hot Hand",
        description: "3 consecutive SR+ pulls in standard pools (excludes Elite & Ult Draft).",
      },
      lucky_streak_5: {
        name: "Blessed Pulls",
        description: "5 consecutive SR+ pulls in standard pools.",
      },
      double_gold_batch: {
        name: "Double Gold",
        description: "Pull at least 2 SSR/UR cards in a single batch of 10+ cards.",
      },
      collect_25: {
        name: "Scout's Ledger",
        description: "Collect 25 unique player cards in your binder.",
      },
      collect_100: {
        name: "Centurion Vault",
        description: "Collect 100 unique player cards in your binder.",
      },
      roster_complete_5v5: {
        name: "Dream Squad",
        description: "Assemble a valid 5v5 Dream Roster (1 Tank, 2 Damage, 2 Support).",
      },
    },
    rosterSlots: {
      T1: "Tank 1",
      T2: "Tank 2",
      D1: "Damage 1",
      D2: "Damage 2",
      S1: "Support 1",
      S2: "Support 2",
    },
    defaultRosterName: "My Dream 5v5",
  },

  app: {
    navAriaLabel: "Primary navigation",
    nav: {
      packs: { label: "Packs", srSuffix: " Stage" },
      supply: { label: "Supply", srSuffix: " & Forge" },
      binder: { label: "Binder", srSuffix: " & Roster" },
      honors: { label: "Honors", srSuffix: " & Bonds" },
    },
    loadingCatalog: "Loading Overwatch Esports player archive...",
    loadingSupply: "Loading Supply Station...",
    loadingBinder: "Loading Binder & Folios...",
    loadingHonors: "Loading Honors & Bonds...",
    loadErrorFallback: "Failed to load catalog. Please refresh to retry.",
    loadErrorDetail: (detail) => `Failed to load catalog: ${detail}`,
    reloadRetry: "Reload & Retry",
    attributionFooter: "Player data via Liquipedia (CC BY-SA 3.0)",
    storageWarnings: {
      unsupported:
        "Local storage is unavailable in this browser. Running in memory-only mode (progress won't survive closing the tab).",
      restricted:
        "Local storage access is restricted (such as Private Mode). Running in memory-only mode—export JSON in Settings to back up.",
      quota:
        "Browser storage quota is full. Switched to memory-only mode—export your JSON save in Settings.",
      write_blocked:
        "Local save writes were blocked by the browser. Running in memory-only mode—back up via JSON export in Settings.",
    },
  },

  topBar: {
    levelTitle: (level, xp, xpNeeded) => `Lv.${level} · ${xp}/${xpNeeded} XP`,
    levelSr: (xp, xpNeeded) => ` (${xp}/${xpNeeded} XP)`,
    subtitlePrefix: "OW Esports 2016–2026 · ",
    subtitleStats: (catalogCount, openedPacks) =>
      `${catalogCount} Cards · ${openedPacks} Opened`,
    muteAria: "Mute audio (M)",
    unmuteAria: "Unmute audio (M)",
    audioTitle: "Toggle audio (M)",
    ratesTitle: "Drop Rates & Pity Rules",
    ratesSr: "Drop Rates & Pool Depth",
    settingsTitle: "Settings, Fast Mode, Save & About",
    settingsLabel: "Settings",
    settingsSrSuffix: " & Save",
    langGroupAria: "Switch interface language",
    langCycleAria: (currentLangName, nextLangName) =>
      `Language: ${currentLangName}. Switch to ${nextLangName}`,
    langSwitchToAria: (langName) => `Switch interface language to ${langName}`,
  },

  packFoil: {
    tearLabel: "TEAR ▸",
    cardsPill: (count) => `${count} ${count === 1 ? "CARD" : "CARDS"}`,
  },

  packStage: {
    milestoneAria: (milestone) => `Pack ${milestone} session check-in`,
    milestonePrompt: (openedPacks) =>
      `You've ripped ${openedPacks} packs this session. Keep going or wrap up with your highlights?`,
    milestoneContinue: "Next Chapter",
    milestoneClosure: "View Highlights",
    tearSliderAria: (packName) => `Slide right to tear open ${packName}`,
    tapOpenSr: (packName) => `Tap to open 1 ${packName}`,
    poolSizeLabel: (count) => `${count} in pool`,
    opaquePityNotice:
      "Dual-track pity protection is active; underlying card odds stay fixed and public. Tap below for the full rules.",
    pitySsrCountdownLabel: "SSR+ in",
    pitySsrCountUpLabel: "SSR+",
    pityUrCountdownLabel: "UR in",
    pityUrCountUpLabel: "UR",
    pityRemaining: (n) => `${n} left`,
    pityFrozen: "Paused",
    softPityActive: "Soft pity boosted",
    viewFullRates: "View Full Drop Rates",
    flipToFrontAria: "Flip back to pack front",
    flipToBackAria: "Flip pack to inspect odds & pity",
    flipToFrontTitle: "Back to front",
    flipToBackTitle: "Inspect back odds & pity",
    openOne: "Open 1 Pack",
    openMulti: "Open",
    openTen: "10-Pack Rip",
    ultDraftCta: "Ult Draft · Pick 1 of 3 (Q)",
    ultDraftReadyCta: "Ult Draft Ready · Pick 1 of 3 (Q)",
    packTrayAria: "Owned packs tray",
    dockPackSr: (packName, count) => ` (${packName}, ${count} owned)`,
    emptyRegionAria: "No packs available",
    emptyBadge: "INVENTORY · 0 PACKS",
    emptyTitle: "Out of Packs",
    emptyDesc:
      "Claim free theme packs at the Supply Station, or run a Scouting Blitz to earn Core Packs.",
    emptyGoSupply: "Go to Supply Station",
    emptyStartBlitz: "Play Scouting Blitz",
    emptyViewHighlight: "View Session Highlight",
  },

  reveal: {
    sealedArchiveHeader: "S01 · ARCHIVE",
    sealedSubBrand: "COLLECTOR EDITION",
    ultDraftTitle: "Ult Draft · Pick 1 of 3 Pro Cards",
    ultDraftSubtitle: "Guaranteed SR+ and counts toward pity; deferring keeps these 3 choices",
    ultDraftDefer: "Hold for Later",
    ultDraftPick: (handle) => `Draft ${handle}`,
    blitzTiers: {
      gold: {
        badge: "Gold Tier · Rounds 1–3",
        desc: "+1 Core Pack · +20% Ult · -3m Speedup",
      },
      master: {
        badge: "Master Tier · Rounds 4–6",
        desc: "+1 Core Pack · +15% Ult · -2m Speedup",
      },
      free_practice: {
        badge: "Free Practice · Round 7+",
        desc: "+40 Dust · +10% Ult",
      },
    },
    blitzQuestionProgress: (step, total) => `Q${step}/${total}`,
    blitzTitle: "Scouting Blitz · Identify the Pro from Clues",
    blitzClue2Pending: "Team & season dossier unlocking...",
    blitzClue2Reveal: "Reveal Clue",
    blitzClue3Pending: "6-axis radar & scout note unlock at 5s",
    blitzClue3Reveal: "Reveal",
    blitzSnipeCorrect: "First-Clue Snipe ✓",
    blitzCorrect: "Spot On ✓",
    blitzWrong: (handle) => `Answer: ${handle}`,
    blitzWishlisted: "★ Wishlisted",
    blitzAddWishlist: "☆ Wishlist",
    blitzNextQuestion: "Next →",
    blitzFinish: "Finish →",
    blitzRedactionToken: "[REDACTED]",
    blitzFallbackRedactedNote: ({ era, seasonLabel, subRole, heroes }) =>
      `Active ${era} (${seasonLabel}) ${subRole} specialist known for ${heroes}.`,
    blitzFallbackFullNote: ({ handle, era, seasonLabel, teamName, subRole, heroes }) =>
      `${handle} (${era} ${seasonLabel} · ${teamName}) ${subRole}, signature heroes: ${heroes}.`,
    revealProgressAria: (pos, total) => `Card ${pos} of ${total}`,
    pityStarterBadge: "Starter Bonus",
    pityTriggeredBadge: "Pity Hit",
    prismGainBadge: (n) => `+${n} ${n === 1 ? "Prism" : "Prisms"}`,
    dustGainBadge: (n) => `+${n} Dust`,
    overloadMaskLabel: "OVERLOAD",
    overloadSurgeLabel: "OVERLOAD SURGE",
    sealedCardAria: (pos) => `Flip sealed player card ${pos}`,
    stampImprintBtn: "Stamp Imprint",
    quickSlotRosterBtn: "Slot in 5v5",
    folioCompleteCta: "Folio Complete · Seal →",
    revealNow: "Reveal Now",
    flipCard: "Flip",
    nextCard: "Next Card",
    continueAction: "Continue",
    nextPack: "Next Pack",
    viewSummary: "View Summary",
    collectAndReturn: "Collect & Return",
    launchUltDraft: "Launch Ult Draft (Q)",
    allDupLedgerTitle: (cards, dust) =>
      `${cards} ${cards === 1 ? "duplicate" : "duplicates"} converted · +${dust} Dust`,
    openAgainCount: (count) => `Open ${count} More`,
    openAgainWithRemaining: (count, remaining) => `Open ${count} More (${remaining} left)`,
    summaryHeader: (packName, cardsDrawn) =>
      `${packName} · ${cardsDrawn} ${cardsDrawn === 1 ? "Card" : "Cards"}`,
    summaryNewLabel: "New",
    returnToStage: "Back to Stage",
    returnToStageWithCount: (remaining) => `Back to Stage (${remaining} left)`,
    goldenTitle: (sessionPacks) =>
      `Session Highlight · ${sessionPacks} ${sessionPacks === 1 ? "Pack" : "Packs"} Opened`,
    goldenFootprint: (eras, regions) =>
      `Spanning ${eras} ${eras === 1 ? "era" : "eras"} · ${regions} ${regions === 1 ? "region" : "regions"}`,
    goToSupply: "Supply Station",
    blitzEarnPacks: "Earn Packs in Blitz",
    ultSetFit: {
      folioComplete: (title) => `Completes "${title}"`,
      rosterEmptySlot: (format, ovr) => `Fills ${format} Starter · ${ovr} OVR`,
      rosterUpgrade: (format, gain) => `${format} Upgrade +${gain} OVR`,
      wishlist: "★ Wishlist Target",
      newCard: "NEW · Binder Discovery",
      dupUr: (dust) => `Dup: +1 Prism & +${dust} Dust`,
      dupDust: (dust) => `Dup: +${dust} Dust`,
    },
  },

  card: {
    astrolabeGroupAria: (handle) => `${handle} six-axis rating astrolabe`,
    astrolabePolygonAria: (handle) =>
      `${handle} stat constellation: click to cycle stat breakdown`,
    ownedThumb: (count) => `Owned ×${count}`,
    unownedThumb: "Unowned",
    ownedDetail: (count) => `Owned ×${count}`,
    unownedDetail: "Not Yet Collected",
    favAddAria: (handle) => `Favorite ${handle}`,
    favRemoveAria: (handle) => `Remove ${handle} from favorites`,
    favLabel: "Favorite",
    favedLabel: "Favorited",
    sixAxisHeader: "SIX-AXIS DOSSIER",
    backFallbackScoutNote: ({ handle, teamName, seasonLabel, subRole, heroes }) =>
      `${handle} · ${teamName} (${seasonLabel}) ${subRole} dossier. Signature heroes: ${heroes}.`,
    rankTopPct: (rank, topPct) => `#${rank} · Top ${topPct}`,
    statPercentile: (pct) => `${ordinal(pct)} percentile`,
    flipCard: "Flip",
    flipToFrontAria: "Flip to card front",
    flipToBackAria: "Flip to card back",
    inspectDetail: "Dossier",
    wikiLinkLabel: "Wiki ↗",
    wikiLinkAria: (handle) => `View ${handle} on Liquipedia`,
    wishlistAdded: "Wishlisted",
    wishlistAdd: "Wishlist",
    imprintSectionTitle: "Personal Steel Imprint (Stamped on Card)",
    bestPackFoundIn: (packName, poolSize, chancePct) =>
      `Best odds in ${packName} (${poolSize}-card pool · ~${chancePct}% per card)`,
    switchToBestPack: "Switch to This Pack",
    scoutNoteTitle: "Scout Report",
    honorsTitle: "Career Accolades",
    ratingCurated: "Rating Source: Curated Editorial",
    ratingAlgorithmic: "Rating Source: Career Metrics",
    liquipediaProfile: "Liquipedia Profile ↗",
  },

  modal: {
    closeAria: "Close dialog",
  },

  supply: {
    title: "Supply Station & Forge",
    subtitle: (maxStacks) =>
      `+1 Refresh Ticket every 15m (cap ${maxStacks}); overflow rolls into Rested Harvest`,
    restedBadge: "RESTED HARVEST",
    restedCount: (packs, max) => `${packs} / ${max} Theme Parcels Stored`,
    restedHasPacksDesc:
      "Your away time safely banked rested theme parcels. Pick any region or role pack whenever you're ready.",
    restedEmptyDesc: (maxStacks, restedMax) =>
      `Once active tickets hit ${maxStacks}, offline time gently banks at 1/3 cadence (90m/pack, up to ${restedMax}) with zero waste.`,
    restedSelectSr: "Choose theme pack for Rested Harvest",
    restedClaimBtn: "Claim 1 Parcel",
    voucherTitle: (count) => `${count} Lv.5 Milestone Theme Pack Voucher${count > 1 ? "s" : ""}`,
    voucherDesc: "Deterministic level-up reward—redeem for any region or role pack.",
    voucherSelectSr: "Select theme pack",
    voucherRedeemBtn: "Redeem Now",
    shelfTitle: "6-Pick-2 Theme Supply Shelf",
    activeTicketsLabel: "Refresh Tickets: ",
    nextTicketEta: (countdown) => `Next ticket in ${countdown} (activities speed up)`,
    ticketsFullStatus: "Full (Rested Harvest active)",
    pickedFreeCount: (picked, max) => `Picked ${picked} / ${max} Free`,
    refreshKeepPin: "Refresh Other 5",
    refreshShelf: "Refresh Shelf",
    unlockNotice: (level) =>
      `Currently Lv.${level}: open 2 packs to reach Lv.2 and unlock Supply & Forge.`,
    backToStage: "Back to Stage",
    slotStock: (slotNum, owned) => `#${slotNum} · Stock ×${owned}`,
    pinLabel: "Pin",
    pinnedLabel: "Pinned",
    pinAria: (slotNum) => `Pin shelf slot #${slotNum} for free`,
    unpinAria: (slotNum) => `Unpin shelf slot #${slotNum}`,
    pinTitle: "Free Pin (keep 1 slot locked across shelf refreshes)",
    capSsrBadge: "SSR Cap · UR Pity Paused",
    claimedBadge: "Claimed ✓",
    pickFirstFree: "Use 1 Ticket (Free Pick 1/2)",
    pickSecondFree: "Claim Free (Pick 2/2)",
    pickThirdExtra: (cost) => `Extra 3rd Pick (${cost} Dust)`,
    waitTicketHint: "Wait for ticket or run Blitz to speed up",
    needRefreshHint: "Refresh shelf for a new round",
    justPickedBanner: (packName, stock) => `Picked "${packName}" (Stock ×${stock})`,
    openJustPickedCta: (stock) => `Open Picked Pack (×${stock}) →`,
    forgeTitle: "Scout Dust Exchange & Prism UR Forge",
    forgeDesc:
      "Duplicates auto-convert to Dust (+15% from Lv.10). Duplicate URs also grant 1 Prism—spend 2 Prisms to forge any unowned UR.",
    requiresLevel: (lv) => `Unlocks at Lv.${lv}`,
    selectThemePackSr: "Select theme pack to craft",
    craftBtn: "Craft",
    allUrOwned: "Every Hall of Fame UR collected!",
    selectUrSr: "Select unowned UR to forge",
    forgeUrBtn: "Forge UR",
    craftWithDust: (cost) => `Craft for ${cost} Dust`,
    insufficientDustBtn: (cost) => `Need ${cost} Dust`,
    shelfHints: {
      fallback: "Theme Pool",
      wishlist: (handle) => `Contains Wishlist: ${handle}`,
      folioGap: (owned, total, title) => `Completes ${owned}/${total} "${title}"`,
      rosterGap: (roleFull) => `Roster Gap: ${roleFull}`,
      unownedRate: (pct, unowned, total) => `${pct}% Unowned (${unowned}/${total})`,
    },
  },

  binder: {
    tabFolios: (sealed, total) => `Curated Folios (${sealed}/${total})`,
    tabCatalog: (owned, total) => `Full Catalog (${owned}/${total})`,
    tabRoster: (format) => `Dream Roster (${format})`,
    completionRateLabel: "Completion",
    foliosHeading: "Curated Folios · 36 Archival Editions",
    foliosDesc:
      "Compact 3–5 card sets with zero currency strings—pure editorial curation. Sets with 2+ cards float to the top; wax-seal completed sets for curator essays (-1m Supply speedup).",
    folioFilterAll: (total) => `All ${total}`,
    folioFilterDynasty: "Dynasty Runs",
    folioFilterMatrix: "Cross-Era Matrix",
    folioFilterSealed: (sealed) => `Sealed (${sealed})`,
    foliosLoading: "Binding curated folios...",
    folioKindDynasty: "Dynasty Run",
    folioKindMatrix: "Cross-Era Matrix",
    folioMissingHint: (missing) => `${missing} away from seal`,
    folioSealedBadge: "Sealed ✓",
    folioSealCta: "Wax Seal · Unlock Essay",
    folioBookmarked: "📌 Bookmarked",
    folioBookmark: "📌 Bookmark",
    folioSlotFallback: (num) => `Slot ${num}`,
    folioUnownedSlot: (rarity) => `${rarity} · Unowned`,
    curatorEssayLabel: "CURATOR'S ESSAY",
    folioPagination: (page, totalPages, count) =>
      `Page ${page} / ${totalPages} (${count} folios)`,
    searchSrLabel: "Search player handle, team, or signature hero",
    searchPlaceholder: "Search handle, team, or hero (e.g. Proper, Tracer, Shock)",
    synergyFilterBanner: (name) => `Filtering by bond: ${name}`,
    clearSynergyFilter: "Clear Bond Filter",
    filterEra: "Era",
    allEras: "All Eras",
    filterRegion: "Region",
    allRegions: "All Regions",
    filterRole: "Role",
    allRoles: "All Roles",
    filterRarity: "Rarity",
    allRarities: "All Rarities",
    filterOwned: "Ownership",
    ownedAll: "All Cards",
    ownedOnly: "Owned Only",
    unownedOnly: "Unowned Only",
    favOnly: "Favorites ★",
    wishOnly: (count) => `Wishlist (${count}/3)`,
    sortLabel: "Sort By",
    sortOvr: "OVR: High to Low",
    sortRarity: "Rarity: High to Low",
    sortEra: "Era Order",
    matchSummary: (total, pageSize, page, totalPages) =>
      `${total} cards matched (up to ${pageSize}/page · Page ${page}/${totalPages})`,
    noMatches: "No cards match the current filters.",
    rosterLockedNotice: (openedPacks) =>
      `Dream Roster unlocks right after Pack #2 (${openedPacks} opened so far).`,
    rosterLockedCta: "Open Pack #2 on Stage",
    rosterTitle5v5: "Dream Roster Board · 5v5 (1T-2D-2S)",
    rosterTitle6v6: "Dream Roster Board · Classic 6v6 (2T-2D-2S)",
    rosterSubtitle:
      "Slot owned cards by eligible role with no duplicate players across eras. First trigger of each chemistry reaction grants -1m Supply speedup.",
    rosterSlotted: (filled, required) => `Slotted ${filled} / ${required}`,
    rosterCompleteBadge: "Roster Valid ✓",
    reactionsTitle: (count) => `Team Chemistry (${count} active)`,
    reactionsEmptyHint:
      "Combine 3+ dynasty teammates, 4+ national squad pros, all 4 eras, or a Main + Flex Support axis to trigger cascade chemistry.",
    removeSlotBtn: "Remove",
    pickSlotPrompt: (roleFull) => `+ Select ${roleFull}`,
    coachDispatchHeader: "CROSS-ERA COACH DISPATCH",
    slotPickerTitle: (slotLabel, count) => `Select Owned ${slotLabel} (${count} eligible)`,
    slotPickerEmpty: (roleFull) =>
      `No eligible owned ${roleFull} cards yet—rip more packs to fill this slot.`,
    reactions: {
      dynasty: (name, count, fromBond) => ({
        label: `Dynasty Reunion · ${name}`,
        detail: fromBond
          ? `${count} bond teammates reunited on the roster`
          : `${count} dynasty core players reunited`,
      }),
      national: (country, count) => ({
        label: `National Chemistry · ${country}`,
        detail: `${count} players sharing ${country} national-team roots`,
      }),
      region: (region) => ({
        label: `Regional Unity · ${region}`,
        detail: `Full squad representing the ${region} region`,
      }),
      eraResonance: (era) => ({
        label: `Era Resonance · ${era}`,
        detail: `Entire lineup forged in the ${era} era`,
      }),
      decadeSpan: () => ({
        label: "Decade Span · All 4 Eras",
        detail: "Combines APEX, OWL, OWCS, and OWWC pros in one lineup",
      }),
      supportPair: () => ({
        label: "Complete Support Axis",
        detail: "Balanced Main Support + Flex Support backline",
      }),
      tankPair: () => ({
        label: "Classic Tank Duo",
        detail: "Classic Main Tank + Off Tank frontline synergy",
      }),
    },
    coachBrief: {
      empty: {
        headline: "Board Awaiting First Signing",
        subline: "Open 2 packs to start drafting your 5v5 Dream Roster",
        commentary:
          "Pair APEX originals with OWCS champions in a single lineup to spark cross-era team chemistry.",
        eraSpanLabel: "Draft Open",
      },
      eraSpanAllFour: "Decade Span · All 4 Eras",
      eraSpanMulti: (erasJoined, years) => `${erasJoined} (~${years}-year span)`,
      eraSpanSingle: (era) => `Pure ${era} Lineup`,
      headlineDecade: (anchorHandle) =>
        `Ten Years of Overwatch · ${anchorHandle} Leads All Eras`,
      headlineDynasty: (reactionLabel) => `${reactionLabel} · Championship Core Reborn`,
      headlineCrossEraSupport: (h1, h2) => `${h1} × ${h2} Cross-Era Support Axis`,
      headlineAnchor: (anchorHandle, format) => `${anchorHandle} Anchors Your ${format} Squad`,
      subline: ({ filled, required, avgOvr, reactions, regionsJoined }) =>
        `${filled}/${required} Filled · Avg ${avgOvr} OVR · ${reactions} Chemistry · ${regionsJoined}`,
      segDynasty: (reactionLabel) =>
        `"${reactionLabel}" anchors this lineup with proven title-winning cohesion.`,
      segCrossEraSupport: (era1, h1, era2, h2) =>
        `${era1} ${h1} pairs with ${era2} ${h2} in the backline, bridging two eras of support tempo.`,
      segMultiRegion: (count, regionsJoined) =>
        `A ${count}-region international roster (${regionsJoined}) built for deep hero-pool flexibility.`,
      segSingleEra: (era) =>
        `Every starter hails from the ${era} era, locking the squad into one shared cadence.`,
      segAnchorFallback: (handle, ovr, teamCode) =>
        `Built around ${handle} (${ovr} OVR · ${teamCode})—fill open roles or add dynasty links to trigger cascade chemistry.`,
    },
  },

  honors: {
    tabHonors: (unlocked, total) => `Honors & Bonds (${unlocked}/${total})`,
    tabLab: "Behavior Lab",
    totalSummary: (packs, cards) => `Packs ${packs} · Cards ${cards}`,
    labHeading: "Live Telemetry Inspector & Behavior Lab",
    labSubtitle:
      "Inspect every anonymous event payload with zero third-party tracking, and explore sandbox arms once unlocked.",
    trophiesHeading: "Honest Trophies (Zero Deadlock · Zero Cheese)",
    trophiesSubtitle:
      "Cold-streak trophies cap at 24 pulls (strictly below the 25-pull hard guarantee), and hot streaks count standard pools only.",
    trophyUnlocked: "Unlocked",
    trophyLocked: "Locked",
    maxNoSrStreak: (n) => `Longest non-SR+ streak: ${n} cards`,
    maxLuckStreak: (n) => `Best standard SR+ streak: ${n}`,
    synergiesHeading: (count) => `${count} Dynasty & National Bonds (click to filter Binder)`,
    synergyProgress: (owned, min, complete) => `${owned} / ${min}${complete ? " ✓" : ""}`,
    viewSynergyInBinder: (count) => `View Members in Binder (${count})`,
  },

  rates: {
    title: "Public Drop Rates, Pool Depth & Dual-Track Pity",
    subtitle: "Derived live from the exact same odds engine that powers every pull—100% synced",
    selectPackLabel: "Inspect Pack:",
    poolHeader: (packName, totalCards) => `${packName} · ${totalCards} Cards`,
    liveRatesBanner: (ssrPct, urPct) =>
      `Live next-card odds: SSR ${ssrPct} · UR ${urPct} (pity active)`,
    colRarity: "Rarity",
    colInPool: "In Pool",
    colPerCard: "Per Card",
    colSlot12: "Slots 1–2",
    colSlot3: "Slot 3 (Finale)",
    colPerPack: "Per Pack ≥1",
    inPoolCount: (n) => `${n}`,
    rulesHeading: "Dual-Track Pity & Fairness Commitments (Tracked Per Card)",
    ruleSrLabel: "SR Hard Pity: ",
    ruleSrBody: (hardMinusOne, hard) =>
      `After ${hardMinusOne} cards without SR+, card #${hard} guarantees SR or higher.`,
    ruleSsrLabel: "SSR Midpoint Relay & Soft/Hard Pity: ",
    ruleSsrBody: (relayPity, relayDust, softStart, hard) =>
      `Card #${relayPity} without SSR+ grants +${relayDust} relay Dust. From card #${softStart}, SSR odds rise +2.5% per card until card #${hard} guarantees SSR+.`,
    ruleUrLabel: "UR Soft/Hard Pity & 150-Pull Theme Lock: ",
    ruleUrBody: (softStart, hard) =>
      `From card #${softStart}, UR odds rise +0.4% per card until card #${hard} guarantees UR. Any pool with ≥3 theme URs locks the 150th guarantee 100% to that theme (SSR-capped pools pause UR pity).`,
    ruleDupLabel: "Duplicate Protection: ",
    ruleDupBody:
      "UR pulls favor unowned cards at 70%. Duplicate URs also refund 1 Prism (2 Prisms forge any unowned UR).",
    ruleHonestyLabel: "Zero Hidden Odds Red Line: ",
    ruleHonestyBody:
      "First 3 standard packs include Pack #1 SR+ and Pack #3 SSR+. Neither Wishlist nor experiment arms ever alter underlying drop rates, and the 18% Overload Surge is disabled on hard-pity slots.",
  },

  save: {
    title: "Settings & Local Save",
    subtitle: "Language, audio, pacing, and collection progress live locally in your browser",
    languageHeading: "Language",
    languageHint: "Switch between Chinese, English, and Spanish anytime without touching your save.",
    audioPacingHeading: "Audio & Pack Pacing",
    volumeLabel: "Synthesizer Master Volume",
    mutedLabel: "Muted",
    volumeHint: "Real-time local Web Audio synthesis—zero external audio files.",
    fastModeTitle: "Fast Mode (F)",
    fastModeDesc: "Shorter transitions for brisk consecutive pack rips",
    slowRollTitle: "SSR/UR Esports Slow-Roll",
    slowRollDesc: "800ms 3-stage climax reveal (tap anywhere for instant skip)",
    smartSuspenseTitle: "Smart Suspense Protect",
    smartSuspenseDesc: "Preserves a 480ms 2-stage reveal on new SSR/UR pulls in Fast Mode",
    gyroTitle: "Mobile Gyroscope Tilt (Optional)",
    gyroDesc: "Off by default; opt-in only (±6° vestibular-safe tilt)",
    reducedMotionTitle: "Reduced Motion (Fade Over Flight)",
    reducedMotionDesc: "Disables 3D flips and scaling while keeping clean opacity highlights",
    rmFollowSystem: "Follow System",
    rmForceReduced: "Force Reduced",
    rmStandard: "Standard Motion",
    exportHeading: "Export Current Progress",
    exportStats: (level, packs, cards, sealed) =>
      `Lv.${level} · ${packs} ${packs === 1 ? "pack" : "packs"} opened · ${cards} unique ${cards === 1 ? "card" : "cards"} · ${sealed} ${sealed === 1 ? "folio" : "folios"} sealed.`,
    copyJsonBtn: "Copy Save JSON",
    downloadJsonBtn: "Download .json",
    showPlaintextBtn: "Show Raw JSON",
    hidePlaintextBtn: "Hide Raw JSON",
    copySuccess: "Save JSON copied to clipboard.",
    copyFallback:
      "Clipboard access was blocked—use the read-only box below to copy manually, or download the .json file.",
    readonlyPlaintextLabel: "Read-only save JSON (click inside to select all):",
    importHeading: "Import Save Backup (Validated)",
    importDesc:
      "Automatically checks version integrity, strips unknown IDs, and clamps out-of-range values or future timestamps (256 KB max).",
    chooseFileBtn: "Choose Local .json File",
    pasteJsonLabel: "Or paste save JSON directly:",
    validateImportBtn: "Validate & Import",
    importEmptyPrompt: "Paste save JSON or choose a local .json file first.",
    resetHeading: "Reset Local Save",
    resetDesc: "Clears your local collection and level, resetting to 6 starter packs and 80% volume.",
    resetBtn: "Reset Progress",
    confirmResetBtn: "Confirm Reset",
    aboutHeading: "Privacy & About",
    aboutPrivacyPrefix:
      "Zero personal data or accounts collected. Anonymous interaction events (zero cookies, zero third-party trackers) support open UX research. Full source is auditable on ",
    aboutGithubLink: "GitHub",
    aboutPrivacySuffix: ".",
    aboutDisclaimerPrefix:
      "Independent free fan archive, unaffiliated with the game publisher or Overwatch Esports. Player history referenced from ",
    aboutLiquipediaLink: "Liquipedia Overwatch Wiki",
    aboutDisclaimerSuffix: " (CC BY-SA 3.0).",
    shortcutsHint: "Shortcuts: Space rip/flip/next · Q Ult Draft · M Mute · F Fast · ←/→ Switch Pack",
  },

  inspector: {
    modalTitle: "Live Telemetry Inspector",
    modalSubtitle:
      "Open glass-box privacy audit · 0 Cookies · 0 Third-Party Requests · In-Memory Random ID",
    badgeThirdParty: "3rd-Party Requests: 0",
    badgeCookies: "Cookies: 0",
    badgeLocalTelemetry: "Local Telemetry Storage: 0 B",
    badgeSessionStatus: (mode) =>
      `Session: ${
        mode === "dry_run" ? "Reviewer Dry-Run" : mode === "enabled" ? "Recording Anonymously" : "Off"
      }`,
    tablistAria: "Telemetry inspector tabs",
    tabStream: (count) => `Live Stream (${count})`,
    tabDebriefUnlocked: "Debrief & Profile",
    tabDebriefLocked: (opened, threshold) => `Profile (${opened}/${threshold} packs)`,
    tabPrivacy: "Privacy & Controls",
    dryRunBannerTitle: "Reviewer Dry-Run Mode: Live Network Writes Paused",
    dryRunBannerDesc:
      "Below is the exact redacted wire schema preview. Browsing writes nothing to production storage so primary experiment samples stay clean. Use the button below to fire 1 isolated self-test batch.",
    selfTestBtn: "Send 1 Live Self-Test Batch",
    selfTestSending: "Sending...",
    selfTestOk: (status) => `Self-test OK: HTTP ${status} (tagged lab_override=true)`,
    selfTestErr: (status) => `No server response (HTTP ${status}—normal on static previews)`,
    sidLabel: "In-memory random sid (wiped on tab close)",
    queueAndLayersLabel: (layerCount) => `Queue, Active Layers (${layerCount}) & Isolation Flag`,
    queuedEventsLabel: "Queued",
    labOverrideExcluded: "excluded from primary stats",
    recentBatchesTitle: "Recent Outbound Batches Raw JSON (Last 20 — WYSIWYG)",
    flushNowBtn: (queued) => `Flush Queue Now (${queued})`,
    noBatchesNotice:
      "No batches flushed yet (auto-flushes every 15 events, every 15s, or when hiding the tab).",
    batchSummary: (status, httpStatus, eventCount) => {
      const label =
        status === "dry_run"
          ? "Dry Run"
          : status === "sent"
            ? "Sent"
            : status === "failed"
              ? "Failed"
              : status;
      return `${label}${httpStatus ? ` · HTTP ${httpStatus}` : ""} · ${eventCount} ${
        eventCount === 1 ? "event" : "events"
      }`;
    },
    fieldDocsSummary: "Plain-English Field Glossary (Expand All Telemetry Keys)",
    fieldAnnotations: {
      schema_v: "Telemetry wire protocol version (fixed at 1)",
      app_v: "Frontend application build version",
      exp_v: "Active experiment cohort version (2.0 locked baseline)",
      sid: "In-memory random UUID v4 (0 bytes in localStorage or cookies; cleared on close)",
      is_reset_sid: "Whether the user manually reset their anonymous session ID",
      lab_override: "True if debrief/sandbox/reviewer preview was opened (excludes from ITT stats)",
      exp_arms: "Stateless FNV-1a bucket assignment (underlying drop odds stay 100% constant)",
      ctx: "Coarse context tags (audio on/off boolean only—never volume level, UA, or fingerprint)",
      t_rel_ms: "Milliseconds since page load (no wall-clock timestamp to prevent side-channel links)",
      inter_pull_ms: "Total milliseconds between consecutive pack opens (including animations)",
      decision_inter_pull_ms:
        "Pure decision latency excluding animation time, isolating pity goal-gradient pacing",
      climax_hold_ms: "Time spent inspecting a spotlight highlight card before advancing to summary",
      all_dup_low: "Whether the batch triggered the silent matte ledger for all-duplicate N/R cards",
      ssr_pity_before: "SSR pity counter immediately before this pull (for framing regression accuracy)",
      ur_pity_before: "UR pity counter immediately before this pull (paused on SSR-capped pools)",
      end_trigger: "Session pause trigger enum (zero packs / post-pity / post-UR / normal)",
    },
    debriefLockedTitle: (threshold) =>
      `Behavior Profile & Randomness Debrief Unlock at Pack #${threshold}`,
    debriefLockedDesc: (opened) =>
      `Opened ${opened} packs so far. To keep the pity-framing study free from observer bias around your first SSR guarantee, debriefing unlocks automatically at max(22, first SSR reset + 4) packs.`,
    debriefUnlockEarlyBtn:
      "I Understand · Unlock Debrief & Sandbox Early (Marks lab_override=true)",
    chapter1Title:
      "CHAPTER 01 · Three Domains of Randomness (Clear Math Without Shaming Rational Intuition)",
    domain1Title: "Domain 1 · Independent Draws (Pulls 1–34)",
    domain1Desc:
      "Before soft pity kicks in, every card is strictly i.i.d. A cold streak never alters the next base roll, with zero hidden comeback rigging.",
    domain2Title: "Domain 2 · Bayesian Soft-Pity Updating (≥35 / ≥100)",
    domain2Desc:
      "Past 35/100 pulls, published rules add +2.5% / +0.4% per card. Rising anticipation near hard pity is rational Bayesian updating.",
    domain3Title: "Domain 3 · Small-Sample Variance & Ovsiankina Recovery",
    domain3Desc:
      "Streaks and pauses in small samples follow natural binomial variance; micro-folios use calm Ovsiankina resumption rather than nagging urgency.",
    dim1Title: "Dimension 1 · Ritual vs. Efficiency",
    archetypes: {
      ritualist: "Ritual Collector (prefers manual foil tears & savoring each card)",
      balanced: "Balanced Explorer (blends tactile ritual with brisk pacing)",
      efficiency_hunter: "Efficiency Hunter (favors Fast Mode & rapid multi-rips)",
    },
    dim1Stats: (dragPct, fastSkipPct, medianSec) =>
      `Manual tear ${dragPct}% · Fast/skip ${fastSkipPct}%${
        medianSec !== null ? ` · Median decision ${medianSec}s` : ""
      }`,
    dim2Title: "Dimension 2 · Pity Goal-Gradient & 50% Inflection",
    dim2Trend: (speedup, absPct) =>
      `Decision tempo ${speedup ? "accelerated" : "slowed"} by ${absPct}% near soft pity`,
    dim2Stats: (baseSec, nearSec, halfShiftPct) =>
      `Low pity ${baseSec}s vs. Soft pity ${nearSec}s${
        halfShiftPct !== null
          ? ` · Halfway shift ${halfShiftPct > 0 ? "+" : ""}${halfShiftPct}%`
          : ""
      }`,
    dim2Collecting: "Collecting samples (cross one soft-pity cycle to unlock)",
    dim2CollectingDesc:
      "Tracks pure decision latency from Pack #4 onward, comparing early/late halves (25-pull midpoint) and ≥35 soft-pity cadence.",
    dim2SaturationWarn: (skipPct) =>
      `Satiation check: late-third skip rate reached ${skipPct}%—great moment to browse your folios or take a breather.`,
    dim3Title: "Dimension 3 · Zero-Pack Response Persona",
    personas: {
      tactical_scout: "Tactical Scout (jumps into 3-clue Scouting Blitz when out of packs)",
      craft_alchemist: "Forge Alchemist (uses Supply Station & Dust exchange to target gaps)",
      sprint_opener: "Sprint Opener (leans into multi-pack rips to push collection speed)",
      zen_collector: "Zen Collector (collects curated folios at an unhurried pace)",
    },
    dim3Stats: (blitz, craftSupply, multiPull) =>
      `Blitz ${blitz} · Supply/Forge ${craftSupply} · Multi-rips ${multiPull}`,
    dim4Title: "Dimension 4 · Exact Conditional Odds & Luck Z-Score",
    dim4ZScore: (zSigned, pct) => `Z = ${zSigned} (${ordinal(pct)} percentile of exact distribution)`,
    verdicts: {
      lucky: "Above mathematical expectation (hot variance)",
      within_expected: "Squarely within normal random variance",
      unlucky: "Below mathematical expectation (normal variance, zero rigging)",
    },
    dim4Stats: (verdict, totalCards, ssrObs, ssrExp) =>
      `${verdict} · ${totalCards} cards (SSR+ pulled ${ssrObs} / exact expected ${ssrExp})`,
    sandboxTitle:
      "Phase 1 Orthogonal Experiment Sandbox (Preview Any Arm · Real Odds Never Change)",
    sandboxLayers: {
      framing: {
        title: "Exp 2 · Pity Progress Framing (Zero Odds Difference)",
        subtitle:
          "Identical underlying thresholds (SSR 35 soft / 50 hard · UR 100 soft / 150 hard); switches UI framing only.",
        arms: {
          A_opaque: "Arm A · Opaque (Rules Only, Zero Counter)",
          B_count_up: "Arm B · Count-Up (N / 50 Drawn)",
          C_countdown: "Arm C · Countdown (N Left to Guarantee)",
          D_dynamic_small_area: "Arm D · 50% Small-Area Flip (Sandbox)",
        },
      },
      loop: {
        title: "Exp 3 · Zero-Deadtime Loops vs. Timer Control (Zero Odds Difference)",
        subtitle: "Compares zero-cooldown 3-clue Blitz + face-up Ult Draft against Supply wait.",
        arms: {
          A_timer_gate: "Arm A · Supply Timer Only (Control)",
          C_full_zero_deadtime: "Arm C · Ult Draft + Zero-Cooldown Blitz",
        },
      },
    },
    surveyTitle: "Optional 1-Item Anonymous Feedback (Validates Subjective Enjoyment)",
    surveyRatingLabel: "Overall pack-opening pacing (1–5):",
    surveyStopReasonLabel: "If you stopped right now, what's the main reason?",
    stopReasons: {
      curious_done: "Explored the mechanics & satisfied",
      got_target: "Pulled a player I wanted",
      no_packs: "Ran out of packs",
      time_up: "Quick break session",
      bored: "Pacing felt slow or repetitive",
    },
    surveySubmitBtn: "Submit Anonymous Feedback",
    privacyToggleTitle: "Anonymous Research Telemetry",
    privacyGpcNotice:
      "Global Privacy Control (GPC) browser signal detected—telemetry is off by default.",
    privacyToggleDesc:
      "Turning this off immediately halts all event reporting (0 network requests) without affecting local gameplay.",
    privacySwitchOn: "Enabled · Click to Pause",
    privacySwitchOff: "Disabled · Click to Enable",
    resetSidBtn: "Reset In-Memory Session ID (Re-bucket)",
    downloadTelemetryBtn: "Download Session Telemetry JSON",
    ethicsHeading: "Privacy Statement & Research Ethics Boundaries",
    ethicsBullets: [
      {
        strong: "100% Free, Zero Monetization: ",
        text: "Built purely as an interactive design and behavioral UX study—no purchases, paid items, or ads.",
      },
      {
        strong: "Zero Cross-Session Tracking or Local Telemetry Writes: ",
        text: "Telemetry uses only an in-memory random UUID v4 with zero cookies, localStorage, or IndexedDB writes. Local storage holds only your game save and preferences (volume slider is never sent).",
      },
      {
        strong: "Zero Personally Identifiable Information: ",
        text: "No logins, names, emails, device fingerprints, raw user agents, or referrer URLs. Timestamps record only relative ms since load, and the server stores only a coarse UTC date.",
      },
      {
        strong: "Strict Odds Honesty Red Line: ",
        text: "Experiment arms adjust presentation or zero-deadtime loops only—they never alter single-card drop rates or hidden thresholds.",
      },
      {
        strong: "Notice for Visitors Under 16: ",
        text: "Intended for adult players and UX reviewers. If you are under 16, please disable anonymous telemetry above or explore with a guardian's guidance.",
      },
    ],
  },

  store: {
    navLocked: "Pack reveal in progress—finish opening before switching tabs.",
    noPacksStock: "Out of this pack—visit Supply Station or play Scouting Blitz.",
    noPacksEmpty: "No packs left for this selection—switch packs or visit Supply Station.",
    ssrRelayToast: (dust) => `25-Pull Midpoint Relay: +${dust} Scout Dust`,
    trophiesUnlockedToast: (count) =>
      `Unlocked ${count} Honest ${count === 1 ? "Trophy" : "Trophies"}`,
    levelUpToast: (level) => `Reached Lv.${level} (+1 Core Pack · +50 Dust)`,
    ultDraftClaimed: (handle, rarity, isNew) =>
      `Drafted ${handle} (${rarity}${isNew ? " · NEW" : ""})`,
    cdrBlitz: (min) => `Blitz Speedup -${min}m`,
    cdrLoreRead: "First Dossier Read -1m",
    cdrFolioSeal: "Folio Wax Seal -1m",
    cdrRosterCascade: "New Roster Chemistry -1m",
    blitzDoneToast: ({ correct, total, packs, ult, dust, cdrMin }) => {
      const parts = [`Scouting Blitz ${correct}/${total}`];
      if (packs > 0) parts.push(`+${packs} Core Pack`);
      if (ult > 0) parts.push(`+${ult}% Ult`);
      if (dust > 0) parts.push(`+${dust} Dust`);
      if (cdrMin > 0) parts.push(`-${cdrMin}m Speedup`);
      return parts.join(" · ");
    },
    supplyPickToast: (packName) => `Claimed "${packName}" ×1`,
    supplyPinLocked: "Shelf slot pinned for free",
    supplyPinUnlocked: "Shelf pin cleared",
    restedClaimToast: (packName) => `Claimed "${packName}" ×1 from Rested Harvest`,
    supplyRefreshPinned: "Refreshed other 5 slots (pinned pack preserved)",
    supplyRefreshNormal: "Supply shelf refreshed",
    craftCardToast: (handle, rarity) => `Forged ${handle} (${rarity})`,
    craftPackToast: (packName) => `Crafted "${packName}" ×1`,
    voucherRedeemedToast: "Redeemed Theme Pack Voucher ×1",
    wishlistAddedToast: "Added to Wishlist (zero odds modification)",
    wishlistRemovedToast: "Removed from Wishlist",
    imprintStampedToast: (label) => `Stamped "${label}" imprint`,
    folioSealedToast: (title) => `Wax-sealed "${title}" — Curator's Essay unlocked`,
    bookmarkSetToast: (label) => `Bookmarked: ${label}`,
    rosterAirdropToast: (handle, slot) => `Slotted ${handle} into ${slot}`,
    rosterTrophyToast: "Trophy Unlocked: Dream Squad!",
    fastModeLockedToast: "Fast Mode unlocks after 5 packs opened or Lv.5.",
    gyroDeniedToast: "Gyroscope permission declined—staying in static card mode.",
    gyroUnsupportedToast: "Gyroscope tilt is not supported on this device.",
    telemetryOnToast: "Anonymous research telemetry enabled.",
    telemetryOffToast: "Telemetry disabled (0 network requests).",
    sidResetToast: "In-memory anonymous ID reset and re-bucketed.",
    sandboxSwitchedToast: (armId) => `Sandbox switched to ${armId} (real odds unchanged)`,
    surveyDryRunToast: "Dry-run: feedback saved locally only (not sent).",
    surveySubmittedToast: "Thanks for sharing anonymous feedback!",
    saveResetToast: "Local save reset to 6 starter packs.",
    importCatalogNotReady: "Catalog is still loading—try again in a moment.",
    importSuccess: (ignoredCount, clampedCount) => {
      const notes: string[] = [];
      if (ignoredCount > 0) {
        notes.push(`stripped ${ignoredCount} unknown ${ignoredCount === 1 ? "ID" : "IDs"}`);
      }
      if (clampedCount > 0) {
        notes.push(
          `clamped ${clampedCount} out-of-range ${clampedCount === 1 ? "field" : "fields"}`,
        );
      }
      return notes.length > 0
        ? `Save imported (${notes.join(", ")}).`
        : "Save imported successfully!";
    },
    importRejected: (code) => {
      switch (code) {
        case "INVALID_JSON":
          return "Import failed: input is not valid JSON.";
        case "UNSUPPORTED_VERSION":
          return "Import failed: save version is newer than this app supports.";
        case "NON_FINITE_NUMBER":
          return "Import failed: save contains invalid numeric values.";
        case "INVALID_FORMAT":
        default:
          return "Import failed: save structure is incomplete or invalid.";
      }
    },
    errors: {
      supplyFailed: "Could not claim supply slot.",
      supplyPinFailed: "Could not update shelf pin.",
      restedFailed: "Could not claim Rested Harvest parcel.",
      supplyRefreshFailed: "Could not refresh supply shelf.",
      craftFailed: "Craft or forge failed.",
      voucherFailed: "Could not redeem voucher.",
      folioIncomplete: "Complete all cards in this folio before sealing.",
      insufficientDust: (need) =>
        need ? `Not enough Scout Dust (need ${need}).` : "Not enough Scout Dust.",
      insufficientPrisms: (need) =>
        need ? `Not enough Prisms (need ${need}).` : "Not enough Prisms.",
      requiresLevel: (minLevel) => `Requires Lv.${minLevel} to unlock.`,
      allSsrOwned: "You already own every SSR card!",
      urAlreadyOwned: "You already own this UR—pick another unowned UR.",
      noSupplyStacks: "No Refresh Tickets available—wait or run Scouting Blitz to speed up.",
      supplyLockedLv2: "Supply Station unlocks at Lv.2.",
      supplyRoundFull: "This supply round is full—refresh the shelf for a new set.",
      supplyFinishFreePicks: "Claim both free picks before refreshing the shelf.",
      supplySlotAlreadyClaimed: "This slot was already claimed in the current round.",
      noRestedVouchers: "No Rested Harvest parcels available yet.",
      noThemeVouchers: "No Theme Pack Vouchers available.",
    },
  },
};

export default messages;
