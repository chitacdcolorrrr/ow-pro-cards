import type { UiMessages } from "../types.js";

const messages: UiMessages = {
  meta: {
    htmlLang: "es",
    title: "OVERTIME · Archivo de Cartas de Overwatch Esports",
    description:
      "336 cartas de jugadores profesionales y 36 colecciones curadas de una década de Overwatch Esports (2016–2026). Archivo gratuito.",
    brandMark: "OVERTIME",
    brandSub: "Tiempo Extra",
    brandFull: "OVERTIME · Tiempo Extra",
    langName: "Español",
    langShort: "ES",
    levelPrefix: "Nv.",
    xpUnit: "EXP",
    serialPrefix: "N.º ",
    minutesShort: (min) => `${min} min`,
  },

  common: {
    close: "Cerrar",
    cancel: "Cancelar",
    confirm: "Confirmar",
    dismiss: "Entendido",
    back: "Volver",
    next: "Siguiente",
    prevPage: "Anterior",
    nextPage: "Siguiente",
    reset: "Limpiar",
    filter: "Filtros",
    collapse: "Ocultar",
    exit: "Salir",
    on: "Sí",
    off: "No",
    retry: "Reintentar",
    newBadge: "NUEVA",
    dust: "Polvo",
    dustShort: "Polvo",
    prisms: "Prismas",
    prismShort: "Prisma",
    ultCharge: "Carga definitiva",
  },

  domain: {
    rarities: {
      N: "N · Común",
      R: "R · Rara",
      SR: "SR · Épica",
      SSR: "SSR · Legendaria",
      UR: "UR · Salón de la Fama",
    },
    roles: {
      TANK: { badge: "TANQUE", full: "Tanque" },
      DAMAGE: { badge: "DAÑO", full: "Daño (DPS)" },
      SUPPORT: { badge: "APOYO", full: "Apoyo" },
      FLEX: { badge: "FLEX", full: "Flex" },
    },
    subRoles: {
      "Main Tank": { full: "Tanque principal", short: "Main Tank" },
      "Off Tank": { full: "Tanque secundario", short: "Off-Tank" },
      Hitscan: { full: "Hitscan", short: "Hitscan" },
      "Flex DPS": { full: "DPS Flex", short: "DPS Flex" },
      "Main Support": { full: "Apoyo principal", short: "Main Support" },
      "Flex Support": { full: "Apoyo flex", short: "Flex Support" },
      Hyperflex: { full: "Hiperflex", short: "Hiperflex" },
    },
    eras: {
      APEX: "APEX (2016–17)",
      OWL: "OWL (2018–23)",
      OWCS: "OWCS (2024–26)",
      OWWC: "Mundial OWWC",
    },
    regions: {
      KR: "KR · Corea",
      NA: "NA · Norteamérica",
      EMEA: "EMEA",
      CN: "CN · China",
      APAC: "APAC",
    },
    editions: {
      CAREER: "Trayectoria",
      ORIGIN: "Origen",
      ROLE_STAR: "Estrella de Rol",
      ICON: "Emblema",
      MVP: "MVP de temporada",
      CHAMPION: "Campeón",
    },
    stats: {
      mec: {
        code: "MEC",
        name: "Mecánica",
        desc: "Precisión de tiro, duelos individuales y ejecución técnica",
      },
      imp: {
        code: "IMP",
        name: "Impacto",
        desc: "Jugadas decisivas, remontadas y peso en playoffs",
      },
      flx: {
        code: "FLX",
        name: "Versatilidad",
        desc: "Amplitud de héroes dominados y adaptación al meta",
      },
      syn: {
        code: "SIN",
        name: "Sinergia",
        desc: "Coordinación en equipo, protección y química de escuadra",
      },
      lon: {
        code: "LON",
        name: "Longevidad",
        desc: "Vigencia al máximo nivel entre temporadas y eras",
      },
      ach: {
        code: "LOG",
        name: "Logros",
        desc: "Títulos internacionales, premios MVP y distinciones",
      },
    },
    imprints: {
      "\u7237\u9752\u56de": "NOSTALGIA",
      "\u64cd\u4f5c\u602a": "CRACK",
      "\u9006\u98ce\u6551\u4e3b": "DECISIVO",
      "\u610f\u96be\u5e73": "SIN CORONA",
      "\u672c\u547d\u9009\u624b": "FAVORITO",
      "\u738b\u671d\u57fa\u77f3": "DINASTÍA",
    },
    urPolicies: {
      full: {
        tag: "Fondo UR temático completo",
        shortTag: "UR propio",
        detail:
          "Este fondo temático incluye 8 o más cartas UR. Toda UR obtenida sale al 100% de este fondo, incluida la garantía fija de 150 cartas.",
      },
      fifty_fifty_standard: {
        tag: "Fondo UR mixto 50/50",
        shortTag: "UR 50/50",
        detail:
          "Este fondo temático incluye de 3 a 7 UR. Las UR normales se reparten 50% temático / 50% general, pero la garantía fija de 150 cartas asegura al 100% una UR de este tema.",
      },
      cap_ssr: {
        tag: "Tope SSR (garantía UR en pausa)",
        shortTag: "Tope SSR",
        detail:
          "Este fondo cuenta con menos de 3 UR, por lo que su probabilidad pasa íntegra a SSR. Tu contador de garantía UR queda en pausa sin reiniciarse.",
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
      "soldier-76": "Soldado: 76",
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
      KOR: "Selección de Corea del Sur",
      USA: "Selección de EE. UU.",
      KSA: "Selección de Arabia Saudita",
      CHN: "Selección de China",
      CAN: "Selección de Canadá",
      FIN: "Selección de Finlandia",
      SWE: "Selección de Suecia",
      FRA: "Selección de Francia",
      GBR: "Selección de Gran Bretaña",
      JPN: "Selección de Japón",
      AUS: "Selección de Australia",
      THA: "Selección de Tailandia",
    },
    seasonTokens: {
      career: "Carrera",
      origin: "Origen",
      stockholm: "Estocolmo",
      tokyo: "Tokio",
    },
    packs: {
      "ow-core": {
        name: "Sobre Base All-Star",
        description: "Fondo completo de todas las eras y regiones, con cierre potenciado en la ranura 3.",
        dockLabel: "Base",
        foilHero: "BASE",
        foilShort: "BASE",
        seriesCode: "S01 · BASE",
        shortTag: "Fondo completo",
        shelfCode: "BASE",
      },
      "ow-elite": {
        name: "Sobre Élite",
        description:
          "Tasas elevadas y ranura 3 garantizada SR+ (no cuenta para rachas de sobres estándar).",
        dockLabel: "Élite",
        foilHero: "ÉLITE",
        foilShort: "ÉLITE",
        seriesCode: "S01 · ÉLITE",
        shortTag: "Ranura 3 SR+",
        shelfCode: "SR+",
      },
      "region-kr": {
        name: "Sobre Región KR",
        description: "Estrellas profesionales de Corea en APEX, OWL, OWCS y OWWC.",
        dockLabel: "KR",
        foilHero: "COREA",
        foilShort: "KR",
        seriesCode: "REG · KR",
        shortTag: "Corea",
        shelfCode: "KR",
      },
      "region-na": {
        name: "Sobre Región NA",
        description: "Jugadores profesionales de Norteamérica y el circuito panamericano.",
        dockLabel: "NA",
        foilHero: "N. AMÉRICA",
        foilShort: "NA",
        seriesCode: "REG · NA",
        shortTag: "Norteamérica",
        shelfCode: "NA",
      },
      "region-emea": {
        name: "Sobre Región EMEA",
        description:
          "Talento de Europa, Medio Oriente y África, incluida la generación dorada saudí.",
        dockLabel: "EMEA",
        foilHero: "EMEA",
        foilShort: "EMEA",
        seriesCode: "REG · EMEA",
        shortTag: "EMEA",
        shelfCode: "EMEA",
      },
      "region-cn": {
        name: "Sobre Región CN",
        description: "Figuras profesionales de China y referentes de su selección nacional.",
        dockLabel: "CN",
        foilHero: "CHINA",
        foilShort: "CN",
        seriesCode: "REG · CN",
        shortTag: "China",
        shelfCode: "CN",
      },
      "region-apac": {
        name: "Sobre Región APAC",
        description: "Jugadores destacados de Japón, Australia y el Sudeste Asiático.",
        dockLabel: "APAC",
        foilHero: "APAC",
        foilShort: "APAC",
        seriesCode: "REG · APAC",
        shortTag: "APAC",
        shelfCode: "APAC",
      },
      "role-tank": {
        name: "Sobre Rol Tanque",
        description: "Todos los jugadores elegibles como Tanque, incluidos perfiles Flex.",
        dockLabel: "Tanque",
        foilHero: "TANQUE",
        foilShort: "TANQ",
        seriesCode: "ROL · TANQUE",
        shortTag: "Solo Tanque",
        shelfCode: "TANQ",
      },
      "role-damage": {
        name: "Sobre Rol Daño",
        description: "Todos los jugadores elegibles como Daño (DPS), incluidos perfiles Flex.",
        dockLabel: "Daño",
        foilHero: "DAÑO",
        foilShort: "DAÑO",
        seriesCode: "ROL · DAÑO",
        shortTag: "Solo Daño",
        shelfCode: "DAÑO",
      },
      "role-support": {
        name: "Sobre Rol Apoyo",
        description: "Todos los jugadores elegibles como Apoyo, incluidos perfiles Flex.",
        dockLabel: "Apoyo",
        foilHero: "APOYO",
        foilShort: "APOYO",
        seriesCode: "ROL · APOYO",
        shortTag: "Solo Apoyo",
        shelfCode: "APOYO",
      },
      "era-apex": {
        name: "Sobre Era APEX",
        description: "Leyendas fundacionales de la era coreana APEX (2016–2017).",
        dockLabel: "APEX",
        foilHero: "APEX",
        foilShort: "APEX",
        seriesCode: "ERA · APEX",
        shortTag: "Era APEX",
        shelfCode: "APEX",
      },
      "era-owl": {
        name: "Sobre Era OWL",
        description: "Referentes de las seis temporadas de la Overwatch League (2018–2023).",
        dockLabel: "OWL",
        foilHero: "OWL",
        foilShort: "OWL",
        seriesCode: "ERA · OWL",
        shortTag: "Era OWL",
        shelfCode: "OWL",
      },
      "era-owcs": {
        name: "Sobre Era OWCS",
        description: "Campeones y referentes actuales de la Champions Series (2024–2026).",
        dockLabel: "OWCS",
        foilHero: "OWCS",
        foilShort: "OWCS",
        seriesCode: "ERA · OWCS",
        shortTag: "Era OWCS",
        shelfCode: "OWCS",
      },
      "era-owwc": {
        name: "Sobre Mundial OWWC",
        description: "Figuras históricas de las selecciones de la Copa Mundial.",
        dockLabel: "OWWC",
        foilHero: "OWWC",
        foilShort: "OWWC",
        seriesCode: "ERA · OWWC",
        shortTag: "Mundial",
        shelfCode: "OWWC",
      },
    },
    recipes: {
      "craft-core-pack": "Sobre Base (3 cartas)",
      "craft-theme-pack": "Sobre temático a elección (3 cartas)",
      "craft-elite-pack": "Sobre Élite (ranura 3 SR+)",
      "craft-unowned-ssr": "SSR no obtenida garantizada",
      "recast-unowned-ur": "Forja prismática: UR elegida",
    },
    trophies: {
      first_pack: {
        name: "Primer rasgado",
        description: "Abre tu primer sobre de cartas profesionales.",
      },
      first_ssr: {
        name: "Leyenda dorada",
        description: "Obtén tu primera carta SSR o superior.",
      },
      first_ur: {
        name: "Prisma del Salón",
        description: "Obtén tu primera carta UR del Salón de la Fama.",
      },
      unlucky_12: {
        name: "Mala racha",
        description: "12 cartas estándar sin SR+ (muy por debajo de la garantía fija de 25).",
      },
      unlucky_18: {
        name: "Sequía total",
        description: "18 cartas estándar seguidas sin obtener SR+.",
      },
      unlucky_24: {
        name: "Al borde de la garantía",
        description: "24 cartas estándar sin SR+, justo antes de la garantía fija en la n.º 25.",
      },
      lucky_streak_3: {
        name: "Buena racha",
        description: "3 cartas SR+ seguidas en fondos estándar (excluye Élite y Draft).",
      },
      lucky_streak_5: {
        name: "Mano bendita",
        description: "5 cartas SR+ seguidas en fondos estándar.",
      },
      double_gold_batch: {
        name: "Doble oro",
        description: "Consigue al menos 2 cartas SSR/UR en una tanda de 10 o más cartas.",
      },
      collect_25: {
        name: "Cuaderno de ojeo",
        description: "Reúne 25 cartas distintas en tu álbum.",
      },
      collect_100: {
        name: "Cien cartas",
        description: "Reúne 100 cartas distintas en tu álbum.",
      },
      roster_complete_5v5: {
        name: "Equipo reunido",
        description: "Completa una alineación 5v5 válida (1 Tanque, 2 Daño, 2 Apoyo).",
      },
    },
    rosterSlots: {
      T1: "Tanque 1",
      T2: "Tanque 2",
      D1: "Daño 1",
      D2: "Daño 2",
      S1: "Apoyo 1",
      S2: "Apoyo 2",
    },
    defaultRosterName: "Mi 5v5 ideal",
  },

  app: {
    navAriaLabel: "Navegación principal",
    nav: {
      packs: { label: "Sobres", srSuffix: " · Mesa" },
      supply: { label: "Taller", srSuffix: " de suministros y forja" },
      binder: { label: "Álbum", srSuffix: " y equipo" },
      honors: { label: "Honores", srSuffix: " y vínculos" },
    },
    loadingCatalog: "Cargando archivo de jugadores de Overwatch Esports...",
    loadingSupply: "Cargando estación de suministros...",
    loadingBinder: "Cargando álbum y colecciones...",
    loadingHonors: "Cargando honores y vínculos...",
    loadErrorFallback: "Error al cargar el catálogo. Recarga la página.",
    loadErrorDetail: (detail) => `Error al cargar el catálogo: ${detail}`,
    reloadRetry: "Recargar y reintentar",
    attributionFooter: "Datos de jugadores vía Liquipedia (CC BY-SA 3.0)",
    storageWarnings: {
      unsupported:
        "Este navegador no admite almacenamiento local. Modo solo memoria activo (el progreso no se conservará al cerrar la pestaña).",
      restricted:
        "Acceso restringido al almacenamiento local (como modo privado). Modo solo memoria activo; exporta un respaldo JSON en Ajustes.",
      quota:
        "Cuota de almacenamiento local llena. Se activó el modo solo memoria; exporta tu partida en JSON desde Ajustes.",
      write_blocked:
        "El navegador bloqueó el guardado local. Modo solo memoria activo; guarda un respaldo JSON desde Ajustes.",
    },
  },

  topBar: {
    levelTitle: (level, xp, xpNeeded) => `Nv.${level} · ${xp}/${xpNeeded} EXP`,
    levelSr: (xp, xpNeeded) => ` (${xp}/${xpNeeded} EXP)`,
    subtitlePrefix: "OW Esports 2016–2026 · ",
    subtitleStats: (catalogCount, openedPacks) =>
      `${catalogCount} cartas · ${openedPacks} ${openedPacks === 1 ? "abierto" : "abiertos"}`,
    muteAria: "Silenciar (M)",
    unmuteAria: "Activar audio (M)",
    audioTitle: "Alternar sonido (M)",
    ratesTitle: "Probabilidades y garantía",
    ratesSr: "Probabilidades y garantía",
    settingsTitle: "Ajustes, modo rápido, respaldo y acerca de",
    settingsLabel: "Ajustes",
    settingsSrSuffix: " y partida",
    langGroupAria: "Cambiar idioma de la interfaz",
    langCycleAria: (currentLangName, nextLangName) =>
      `Idioma actual: ${currentLangName}. Cambiar a ${nextLangName}`,
    langSwitchToAria: (langName) => `Cambiar idioma de la interfaz a ${langName}`,
  },

  packFoil: {
    tearLabel: "RASGAR ▸",
    cardsPill: (count) => `${count} ${count === 1 ? "CARTA" : "CARTAS"}`,
  },

  packStage: {
    milestoneAria: (milestone) => `Pausa en el sobre ${milestone}`,
    milestonePrompt: (openedPacks) =>
      `Ya abriste ${openedPacks} sobres en esta sesión. ¿Seguir abriendo o cerrar con tu vitrina destacada?`,
    milestoneContinue: "Seguir abriendo",
    milestoneClosure: "Ver vitrina destacada",
    tearSliderAria: (packName) => `Desliza a la derecha para rasgar ${packName}`,
    tapOpenSr: (packName) => `Toca para abrir 1 ${packName}`,
    poolSizeLabel: (count) => `${count} cartas`,
    opaquePityNotice:
      "La protección de garantía doble está activa; las probabilidades base son fijas y públicas. Toca abajo para ver las reglas completas.",
    pitySsrCountdownLabel: "SSR+ en",
    pitySsrCountUpLabel: "SSR+",
    pityUrCountdownLabel: "UR en",
    pityUrCountUpLabel: "UR",
    pityRemaining: (n) => (n === 1 ? "Falta 1" : `Faltan ${n}`),
    pityFrozen: "En pausa",
    softPityActive: "Garantía suave activa",
    viewFullRates: "Ver tabla completa",
    flipToFrontAria: "Volver al frente del sobre",
    flipToBackAria: "Voltear sobre para ver probabilidades y garantía",
    flipToFrontTitle: "Volver al frente",
    flipToBackTitle: "Ver reverso con tasas y garantía",
    openOne: "Abrir 1 sobre",
    openMulti: "Abrir",
    openTen: "Tirada ×10",
    ultDraftCta: "Draft definitivo 1 de 3 (Q)",
    ultDraftReadyCta: "¡Draft listo! Elige 1 de 3 (Q)",
    packTrayAria: "Bandeja de sobres disponibles",
    dockPackSr: (packName, count) => ` (${packName}, ${count} disponibles)`,
    emptyRegionAria: "Sin sobres disponibles",
    emptyBadge: "INVENTARIO · 0 SOBRES",
    emptyTitle: "Sin sobres en mesa",
    emptyDesc:
      "Reclama sobres temáticos gratis en Suministros o juega un Ojeo relámpago para ganar Sobres Base.",
    emptyGoSupply: "Ir a suministros",
    emptyStartBlitz: "Jugar Ojeo relámpago",
    emptyViewHighlight: "Ver vitrina de sesión",
  },

  reveal: {
    sealedArchiveHeader: "S01 · ARCHIVO",
    sealedSubBrand: "TIEMPO EXTRA",
    ultDraftTitle: "Draft definitivo · Elige 1 de 3 profesionales",
    ultDraftSubtitle: "SR+ garantizada y suma a tu garantía; posponer conserva las 3 opciones",
    ultDraftDefer: "Posponer",
    ultDraftPick: (handle) => `Fichar a ${handle}`,
    blitzTiers: {
      gold: {
        badge: "Ronda Oro · 1–3",
        desc: "+1 Sobre Base · +20% Ulti · -3 min recarga",
      },
      master: {
        badge: "Ronda Maestro · 4–6",
        desc: "+1 Sobre Base · +15% Ulti · -2 min recarga",
      },
      free_practice: {
        badge: "Práctica libre · 7+",
        desc: "+40 Polvo · +10% Ulti",
      },
    },
    blitzQuestionProgress: (step, total) => `Pregunta ${step}/${total}`,
    blitzTitle: "Ojeo relámpago · Identifica al profesional por pistas",
    blitzClue2Pending: "Desbloqueando pista de equipo y temporada...",
    blitzClue2Reveal: "Revelar pista",
    blitzClue3Pending: "Radar y nota de ojeo se revelan a los 5 s",
    blitzClue3Reveal: "Revelar",
    blitzSnipeCorrect: "¡Acierto a la primera! ✓",
    blitzCorrect: "¡Correcto! ✓",
    blitzWrong: (handle) => `Respuesta: ${handle}`,
    blitzWishlisted: "★ En deseos",
    blitzAddWishlist: "☆ Desear",
    blitzNextQuestion: "Siguiente →",
    blitzFinish: "Finalizar →",
    blitzRedactionToken: "[OCULTO]",
    blitzFallbackRedactedNote: ({ era, seasonLabel, subRole, heroes }) =>
      `Especialista en ${subRole} durante ${era} (${seasonLabel}), referente con ${heroes}.`,
    blitzFallbackFullNote: ({ handle, era, seasonLabel, teamName, subRole, heroes }) =>
      `${handle} (${era} ${seasonLabel} · ${teamName}), ${subRole} destacado con ${heroes}.`,
    revealProgressAria: (pos, total) => `Carta ${pos} de ${total}`,
    pityStarterBadge: "Bono inicial",
    pityTriggeredBadge: "Garantía",
    prismGainBadge: (n) => `+${n} ${n === 1 ? "Prisma" : "Prismas"}`,
    dustGainBadge: (n) => `+${n} Polvo`,
    overloadMaskLabel: "SOBRECARGA",
    overloadSurgeLabel: "SALTO DE SOBRECARGA",
    sealedCardAria: (pos) => `Voltear carta sellada #${pos}`,
    stampImprintBtn: "Estampar sello",
    quickSlotRosterBtn: "Alinear en 5v5",
    folioCompleteCta: "Colección lista · Sellar →",
    revealNow: "Revelar ya",
    flipCard: "Voltear",
    nextCard: "Siguiente",
    continueAction: "Continuar",
    nextPack: "Siguiente sobre",
    viewSummary: "Ver resumen",
    collectAndReturn: "Recoger y volver",
    launchUltDraft: "Lanzar Draft (Q)",
    allDupLedgerTitle: (cards, dust) =>
      `${cards} ${cards === 1 ? "repetida convertida" : "repetidas convertidas"} · +${dust} de polvo`,
    openAgainCount: (count) => `Abrir ${count} más`,
    openAgainWithRemaining: (count, remaining) => `Abrir ${count} más (quedan ${remaining})`,
    summaryHeader: (packName, cardsDrawn) =>
      `${packName} · ${cardsDrawn} ${cardsDrawn === 1 ? "carta" : "cartas"}`,
    summaryNewLabel: "Nuevas",
    returnToStage: "Volver a sobres",
    returnToStageWithCount: (remaining) => `Volver a sobres (quedan ${remaining})`,
    goldenTitle: (sessionPacks) =>
      `Vitrina destacada · ${sessionPacks} ${sessionPacks === 1 ? "sobre abierto" : "sobres abiertos"}`,
    goldenFootprint: (eras, regions) =>
      `Recorrido por ${eras} ${eras === 1 ? "era" : "eras"} · ${regions} ${regions === 1 ? "región" : "regiones"}`,
    goToSupply: "Ir a suministros",
    blitzEarnPacks: "Ganar sobres en Ojeo",
    ultSetFit: {
      folioComplete: (title) => `Completa «${title}»`,
      rosterEmptySlot: (format, ovr) => `Titular ${format} libre · ${ovr} OVR`,
      rosterUpgrade: (format, gain) => `Mejora ${format} +${gain} OVR`,
      wishlist: "★ En tu lista de deseos",
      newCard: "NUEVA · Estreno en álbum",
      dupUr: (dust) => `Repetida: +1 Prisma y +${dust} polvo`,
      dupDust: (dust) => `Repetida: +${dust} de polvo`,
    },
  },

  card: {
    astrolabeGroupAria: (handle) => `Astrolabio de seis atributos de ${handle}`,
    astrolabePolygonAria: (handle) =>
      `Polígono de atributos de ${handle}: toca para recorrer el detalle`,
    ownedThumb: (count) => `Tienes ×${count}`,
    unownedThumb: "Falta",
    ownedDetail: (count) => `En álbum ×${count}`,
    unownedDetail: "Sin obtener",
    favAddAria: (handle) => `Marcar a ${handle} como favorito`,
    favRemoveAria: (handle) => `Quitar a ${handle} de favoritos`,
    favLabel: "Favorita",
    favedLabel: "Guardada",
    sixAxisHeader: "FICHA DE SEIS EJES",
    backFallbackScoutNote: ({ handle, teamName, seasonLabel, subRole, heroes }) =>
      `${handle} · ${teamName} (${seasonLabel}), ${subRole}. Héroes insignia: ${heroes}.`,
    rankTopPct: (rank, topPct) => `#${rank} · Top ${topPct}`,
    statPercentile: (pct) => `Supera al ${pct}%`,
    flipCard: "Voltear",
    flipToFrontAria: "Ver frente de la carta",
    flipToBackAria: "Ver reverso de la carta",
    inspectDetail: "Ver ficha",
    wikiLinkLabel: "Wiki ↗",
    wikiLinkAria: (handle) => `Ver perfil de ${handle} en Liquipedia`,
    wishlistAdded: "En deseos",
    wishlistAdd: "Desear",
    imprintSectionTitle: "Sello personal (grabado en la carta)",
    bestPackFoundIn: (packName, poolSize, chancePct) =>
      `Mejor opción: ${packName} (fondo de ${poolSize} cartas · ~${chancePct}% por carta)`,
    switchToBestPack: "Elegir este sobre en mesa",
    scoutNoteTitle: "Nota de ojeo",
    honorsTitle: "Palmarés destacado",
    ratingCurated: "Valoración: Curaduría editorial",
    ratingAlgorithmic: "Valoración: Métricas de trayectoria",
    liquipediaProfile: "Perfil en Liquipedia ↗",
  },

  modal: {
    closeAria: "Cerrar ventana",
  },

  supply: {
    title: "Estación de suministros y forja",
    subtitle: (maxStacks) =>
      `+1 vale cada 15 min (máx. ${maxStacks}); al llenarse pasa a la reserva de descanso`,
    restedBadge: "RESERVA DE DESCANSO",
    restedCount: (packs, max) => `${packs} / ${max} sobres temáticos guardados`,
    restedHasPacksDesc:
      "Durante tu pausa se acumularon sobres de descanso. Elige cualquier región o rol cuando quieras.",
    restedEmptyDesc: (maxStacks, restedMax) =>
      `Al llenar los ${maxStacks} vales activos, el tiempo fuera sigue sumando a 1/3 de ritmo (90 min/sobre, hasta ${restedMax}) sin perder nada.`,
    restedSelectSr: "Elegir sobre temático de la reserva de descanso",
    restedClaimBtn: "Reclamar 1 sobre",
    voucherTitle: (count) =>
      `Tienes ${count} ${count === 1 ? "vale" : "vales"} de sobre temático (hito Nv.5)`,
    voucherDesc: "Recompensa fija por subir de nivel: canjea cualquier sobre de región o rol.",
    voucherSelectSr: "Elegir sobre temático",
    voucherRedeemBtn: "Canjear ahora",
    shelfTitle: "Estantería temática · 6 elige 2",
    activeTicketsLabel: "Vales de reposición: ",
    nextTicketEta: (countdown) => `Siguiente vale en ${countdown} (jugar acelera)`,
    ticketsFullStatus: "Al máximo (reserva de descanso activa)",
    pickedFreeCount: (picked, max) => `Elegidos ${picked} / ${max} gratis`,
    refreshKeepPin: "Reponer otras 5",
    refreshShelf: "Reponer estantería",
    unlockNotice: (level) =>
      `Nivel actual Nv.${level}: abre 2 sobres para llegar a Nv.2 y desbloquear Suministros y forja.`,
    backToStage: "Volver a sobres",
    slotStock: (slotNum, owned) => `#${slotNum} · En stock ×${owned}`,
    pinLabel: "Fijar",
    pinnedLabel: "Fijada",
    pinAria: (slotNum) => `Fijar gratis la ranura #${slotNum}`,
    unpinAria: (slotNum) => `Soltar la ranura fijada #${slotNum}`,
    pinTitle: "Fijado gratuito (conserva 1 ranura al reponer la estantería)",
    capSsrBadge: "Tope SSR · Garantía UR en pausa",
    claimedBadge: "Reclamado ✓",
    pickFirstFree: "Usar 1 vale (1.ª elección gratis)",
    pickSecondFree: "Reclamar gratis (2.ª elección)",
    pickThirdExtra: (cost) => `3.ª elección extra (${cost} polvo)`,
    waitTicketHint: "Espera otro vale o acelera con Ojeo relámpago",
    needRefreshHint: "Repón la estantería para una nueva ronda",
    justPickedBanner: (packName, stock) => `Recibiste «${packName}» (stock ×${stock})`,
    openJustPickedCta: (stock) => `Abrir sobre recibido (×${stock}) →`,
    forgeTitle: "Canje de polvo y forja prismática",
    forgeDesc:
      "Las cartas repetidas se convierten en Polvo (+15% desde Nv.10). Las UR repetidas otorgan además 1 Prisma: usa 2 para forjar la UR que prefieras.",
    requiresLevel: (lv) => `Requiere Nv.${lv}`,
    selectThemePackSr: "Elegir sobre temático para canjear",
    craftBtn: "Canjear",
    allUrOwned: "¡Ya reuniste todas las cartas UR del Salón de la Fama!",
    selectUrSr: "Elegir UR no obtenida para forjar",
    forgeUrBtn: "Forjar UR",
    craftWithDust: (cost) => `Canjear por ${cost} de polvo`,
    insufficientDustBtn: (cost) => `Falta polvo (req. ${cost})`,
    shelfHints: {
      fallback: "Fondo temático",
      wishlist: (handle) => `Incluye tu deseo: ${handle}`,
      folioGap: (owned, total, title) => `Completa ${owned}/${total} de «${title}»`,
      rosterGap: (roleFull) => `Vacante en equipo: ${roleFull}`,
      unownedRate: (pct, unowned, total) => `${pct}% sin obtener (${unowned}/${total})`,
    },
  },

  binder: {
    tabFolios: (sealed, total) => `Colecciones (${sealed}/${total})`,
    tabCatalog: (owned, total) => `Índice completo (${owned}/${total})`,
    tabRoster: (format) => `Equipo ideal (${format})`,
    completionRateLabel: "Progreso total",
    foliosHeading: "Colecciones curadas · 36 láminas históricas",
    foliosDesc:
      "Conjuntos de 3 a 5 cartas sin recompensas monetarias: pura curaduría. Al reunir 2 o más cartas suben arriba; sella las completas para abrir su nota editorial (-1 min de recarga).",
    folioFilterAll: (total) => `Todas (${total})`,
    folioFilterDynasty: "Dinastías",
    folioFilterMatrix: "Matriz cruzada",
    folioFilterSealed: (sealed) => `Selladas (${sealed})`,
    foliosLoading: "Encuadernando colecciones...",
    folioKindDynasty: "Dinastía",
    folioKindMatrix: "Matriz cruzada",
    folioMissingHint: (missing) =>
      missing === 1 ? "Falta 1 carta para sellar" : `Faltan ${missing} para sellar`,
    folioSealedBadge: "Sellada ✓",
    folioSealCta: "Sellar · Ver reseña",
    folioBookmarked: "📌 Marcada",
    folioBookmark: "📌 Marcar",
    folioSlotFallback: (num) => `Espacio ${num}`,
    folioUnownedSlot: (rarity) => `${rarity} · Sin obtener`,
    curatorEssayLabel: "NOTA DEL CURADOR",
    folioPagination: (page, totalPages, count) =>
      `Página ${page} / ${totalPages} (${count} colecciones)`,
    searchSrLabel: "Buscar por apodo, equipo o héroe insignia",
    searchPlaceholder: "Buscar jugador, equipo o héroe (ej. Proper, Tracer, Shock)",
    synergyFilterBanner: (name) => `Filtrando por vínculo: ${name}`,
    clearSynergyFilter: "Quitar filtro",
    filterEra: "Era",
    allEras: "Todas las eras",
    filterRegion: "Región",
    allRegions: "Todas las regiones",
    filterRole: "Rol",
    allRoles: "Todos los roles",
    filterRarity: "Rareza",
    allRarities: "Todas las rarezas",
    filterOwned: "Estado",
    ownedAll: "Todas",
    ownedOnly: "Solo obtenidas",
    unownedOnly: "Sin obtener",
    favOnly: "Favoritas ★",
    wishOnly: (count) => `Lista de deseos (${count}/3)`,
    sortLabel: "Ordenar por",
    sortOvr: "OVR de mayor a menor",
    sortRarity: "Rareza de mayor a menor",
    sortEra: "Por era",
    matchSummary: (total, pageSize, page, totalPages) =>
      `${total} cartas encontradas (máx. ${pageSize}/pág. · Pág. ${page}/${totalPages})`,
    noMatches: "Ninguna carta coincide con los filtros actuales.",
    rosterLockedNotice: (openedPacks) =>
      `El Equipo ideal 5v5 se desbloquea tras abrir el sobre n.º 2 (llevas ${openedPacks}).`,
    rosterLockedCta: "Volver a sobres",
    rosterTitle5v5: "Pizarra de equipo ideal · 5v5 (1T-2D-2A)",
    rosterTitle6v6: "Pizarra de equipo ideal · Clásico 6v6 (2T-2D-2A)",
    rosterSubtitle:
      "Solo cartas obtenidas en su rol elegible y sin repetir al mismo jugador entre eras. Cada nueva reacción química otorga -1 min de recarga.",
    rosterSlotted: (filled, required) => `Alineados ${filled} / ${required}`,
    rosterCompleteBadge: "Alineación válida ✓",
    reactionsTitle: (count) => `Química de equipo (${count} activas)`,
    reactionsEmptyHint:
      "Combina 3+ compañeros de dinastía, 4+ de una misma selección, las 4 eras o un dúo de Apoyo principal + flex para activar sinergias.",
    removeSlotBtn: "Quitar",
    pickSlotPrompt: (roleFull) => `+ Elegir ${roleFull}`,
    coachDispatchHeader: "CRÓNICA TÁCTICA DEL ENTRENADOR",
    slotPickerTitle: (slotLabel, count) => `Elegir ${slotLabel} (${count} elegibles)`,
    slotPickerEmpty: (roleFull) =>
      `Aún no tienes cartas elegibles de ${roleFull}. Abre más sobres para reforzar este rol.`,
    reactions: {
      dynasty: (name, count, fromBond) => ({
        label: `Reencuentro de dinastía · ${name}`,
        detail: fromBond
          ? `${count} integrantes del vínculo reunidos en pista`
          : `${count} pilares del mismo equipo reunidos`,
      }),
      national: (country, count) => ({
        label: `Química nacional · ${country}`,
        detail: `${count} jugadores con la misma selección (${country})`,
      }),
      region: (region) => ({
        label: `Unidad regional · ${region}`,
        detail: `Plantilla íntegra de la región ${region}`,
      }),
      eraResonance: (era) => ({
        label: `Resonancia de era · ${era}`,
        detail: `Todo el quinteto proviene de la era ${era}`,
      }),
      decadeSpan: () => ({
        label: "Década completa · 4 eras",
        detail: "Reúne profesionales de APEX, OWL, OWCS y OWWC",
      }),
      supportPair: () => ({
        label: "Dúo de apoyo completo",
        detail: "Equilibrio ideal entre Apoyo principal y Apoyo flex",
      }),
      tankPair: () => ({
        label: "Dúo clásico de tanques",
        detail: "Sinergia frontal entre Tanque principal y secundario",
      }),
    },
    coachBrief: {
      empty: {
        headline: "Pizarra a la espera del primer fichaje",
        subline: "Abre 2 sobres para armar tu equipo ideal 5v5",
        commentary:
          "Mezcla leyendas de APEX con campeones de OWCS en una sola formación para despertar reacciones químicas entre eras.",
        eraSpanLabel: "Sin alinear",
      },
      eraSpanAllFour: "Década completa · 4 eras",
      eraSpanMulti: (erasJoined, years) => `${erasJoined} (~${years} años de recorrido)`,
      eraSpanSingle: (era) => `Formación pura de ${era}`,
      headlineDecade: (anchorHandle) =>
        `Diez años de Overwatch · ${anchorHandle} lidera todas las eras`,
      headlineDynasty: (reactionLabel) => `${reactionLabel} · Núcleo campeón en marcha`,
      headlineCrossEraSupport: (h1, h2) => `Eje de apoyo entre eras: ${h1} × ${h2}`,
      headlineAnchor: (anchorHandle, format) => `${anchorHandle} comanda tu ${format}`,
      subline: ({ filled, required, avgOvr, reactions, regionsJoined }) =>
        `${filled}/${required} titulares · Media ${avgOvr} OVR · ${reactions} sinergias · ${regionsJoined}`,
      segDynasty: (reactionLabel) =>
        `«${reactionLabel}» aporta cohesión de campeonato al bloque titular.`,
      segCrossEraSupport: (era1, h1, era2, h2) =>
        `La retaguardia une a ${h1} (${era1}) con ${h2} (${era2}), enlazando dos generaciones de ritmo competitivo.`,
      segMultiRegion: (count, regionsJoined) =>
        `Selección internacional de ${count} regiones (${regionsJoined}) con enorme versatilidad de héroes.`,
      segSingleEra: (era) =>
        `Toda la alineación pertenece a la era ${era}, compartiendo el mismo pulso táctico.`,
      segAnchorFallback: (handle, ovr, teamCode) =>
        `Construido en torno a ${handle} (${ovr} OVR · ${teamCode}); suma más titulares o vínculos de dinastía para activar sinergias.`,
    },
  },

  honors: {
    tabHonors: (unlocked, total) => `Honores y vínculos (${unlocked}/${total})`,
    tabLab: "Laboratorio",
    totalSummary: (packs, cards) => `Sobres ${packs} · Cartas ${cards}`,
    labHeading: "Inspector de telemetría y laboratorio",
    labSubtitle:
      "Audita cada carga anónima con cero rastreo de terceros y prueba variantes experimentales al desbloquearlas.",
    trophiesHeading: "Trofeos honestos (sin bloqueos ni atajos)",
    trophiesSubtitle:
      "Las malas rachas llegan a 24 cartas (por debajo de la garantía fija de 25), y las buenas rachas solo cuentan en fondos estándar.",
    trophyUnlocked: "Desbloqueado",
    trophyLocked: "Bloqueado",
    maxNoSrStreak: (n) => `Mayor racha sin SR+: ${n} cartas`,
    maxLuckStreak: (n) => `Mejor racha SR+ estándar: ${n}`,
    synergiesHeading: (count) =>
      `${count} vínculos de dinastía y selecciones (toca para filtrar el álbum)`,
    synergyProgress: (owned, min, complete) => `${owned} / ${min}${complete ? " ✓" : ""}`,
    viewSynergyInBinder: (count) => `Ver miembros en el álbum (${count})`,
  },

  rates: {
    title: "Probabilidades públicas, fondos y garantía doble (pity)",
    subtitle: "Calculado en vivo desde la misma fuente matemática que decide cada carta",
    selectPackLabel: "Inspeccionar sobre:",
    poolHeader: (packName, totalCards) => `${packName} · ${totalCards} cartas`,
    liveRatesBanner: (ssrPct, urPct) =>
      `Tasa actual de la siguiente carta: SSR ${ssrPct} · UR ${urPct} (con garantía activa)`,
    colRarity: "Rareza",
    colInPool: "En fondo",
    colPerCard: "Por carta",
    colSlot12: "Ranuras 1–2",
    colSlot3: "Ranura 3 (cierre)",
    colPerPack: "Por sobre ≥1",
    inPoolCount: (n) => `${n}`,
    rulesHeading: "Garantía doble (pity) y compromisos de transparencia (por carta)",
    ruleSrLabel: "Garantía fija SR: ",
    ruleSrBody: (hardMinusOne, hard) =>
      `Tras ${hardMinusOne} cartas sin SR+, la carta n.º ${hard} asegura SR o superior.`,
    ruleSsrLabel: "Relevo intermedio y garantía SSR: ",
    ruleSsrBody: (relayPity, relayDust, softStart, hard) =>
      `Al llegar a ${relayPity} cartas sin SSR+ recibes +${relayDust} de polvo. Desde la carta ${softStart}, la tasa SSR sube +2.5% por carta hasta asegurar SSR+ en la n.º ${hard}.`,
    ruleUrLabel: "Garantía UR y seguro temático (150 cartas): ",
    ruleUrBody: (softStart, hard) =>
      `Desde la carta ${softStart}, la tasa UR sube +0.4% por carta hasta asegurar UR en la n.º ${hard}. Todo fondo con ≥3 UR temáticas fija al 100% la garantía n.º 150 a ese tema (los fondos con tope SSR pausan la garantía UR).`,
    ruleDupLabel: "Protección ante repetidas: ",
    ruleDupBody:
      "Al salir una UR hay 70% de prioridad hacia cartas no obtenidas; toda UR repetida devuelve además 1 Prisma (2 Prismas forjan la UR que elijas).",
    ruleHonestyLabel: "Compromiso sin tasas ocultas: ",
    ruleHonestyBody:
      "Los 3 primeros sobres estándar incluyen SR+ en el 1.º y SSR+ en el 3.º. Ni la lista de deseos ni los grupos experimentales alteran jamás las probabilidades base, y el 18% de Sobrecarga se desactiva en garantías fijas.",
  },

  save: {
    title: "Ajustes y partida local",
    subtitle: "El idioma, el audio, el ritmo y tu colección se guardan localmente en tu navegador",
    languageHeading: "Idioma",
    languageHint: "Cambia entre chino, inglés y español en cualquier momento sin afectar tu partida.",
    audioPacingHeading: "Audio y ritmo de apertura",
    volumeLabel: "Volumen del sintetizador",
    mutedLabel: "Silenciado",
    volumeHint: "Síntesis local de Web Audio en tiempo real, sin archivos externos.",
    fastModeTitle: "Modo rápido (F)",
    fastModeDesc: "Transiciones más breves para abrir sobres a mayor ritmo",
    slowRollTitle: "Revelación dramática SSR/UR",
    slowRollDesc: "Clímax en 3 fases de 800 ms (toca en cualquier punto para saltar)",
    smartSuspenseTitle: "Protección de clímax",
    smartSuspenseDesc: "Conserva una revelación breve de 480 ms en cartas SSR/UR nuevas en modo rápido",
    gyroTitle: "Inclinación por giroscopio (opcional)",
    gyroDesc: "Desactivado por defecto; requiere permiso expreso (±6° seguro)",
    reducedMotionTitle: "Movimiento reducido",
    reducedMotionDesc: "Desactiva giros 3D y escalados; mantiene destellos suaves de opacidad",
    rmFollowSystem: "Seguir sistema",
    rmForceReduced: "Forzar reducido",
    rmStandard: "Estándar",
    exportHeading: "Exportar progreso actual",
    exportStats: (level, packs, cards, sealed) =>
      `Nv.${level} · ${packs} ${packs === 1 ? "sobre abierto" : "sobres abiertos"} · ${cards} ${cards === 1 ? "carta distinta" : "cartas distintas"} · ${sealed} ${sealed === 1 ? "colección sellada" : "colecciones selladas"}.`,
    copyJsonBtn: "Copiar JSON",
    downloadJsonBtn: "Descargar .json",
    showPlaintextBtn: "Ver JSON",
    hidePlaintextBtn: "Ocultar JSON",
    copySuccess: "Respaldo JSON copiado al portapapeles.",
    copyFallback:
      "El navegador bloqueó el portapapeles. Copia manualmente desde el cuadro inferior o descarga el archivo .json.",
    readonlyPlaintextLabel: "JSON de solo lectura (haz clic dentro para seleccionar todo):",
    importHeading: "Importar respaldo (validación segura)",
    importDesc:
      "Verifica la versión del archivo, descarta IDs inválidos y ajusta valores fuera de rango o fechas futuras (máx. 256 KB).",
    chooseFileBtn: "Elegir archivo .json",
    pasteJsonLabel: "O pega el JSON de tu partida aquí:",
    validateImportBtn: "Validar e importar",
    importEmptyPrompt: "Pega un JSON o selecciona un archivo .json local primero.",
    resetHeading: "Reiniciar partida local",
    resetDesc: "Borra tu colección y nivel local para volver a los 6 sobres iniciales y 80% de volumen.",
    resetBtn: "Reiniciar progreso",
    confirmResetBtn: "Confirmar borrado",
    aboutHeading: "Privacidad y acerca de",
    aboutPrivacyPrefix:
      "No recopilamos datos personales ni cuentas. Solo registramos eventos anónimos de interacción (sin cookies ni rastreadores de terceros) para investigación abierta de UX. Código auditable en ",
    aboutGithubLink: "GitHub",
    aboutPrivacySuffix: ".",
    aboutDisclaimerPrefix:
      "Archivo independiente y gratuito hecho por fans, sin afiliación oficial con el editor del juego ni con Overwatch Esports. Trayectorias consultadas en ",
    aboutLiquipediaLink: "Liquipedia Overwatch Wiki",
    aboutDisclaimerSuffix: " (CC BY-SA 3.0).",
    shortcutsHint:
      "Atajos: Espacio abrir/voltear/seguir · Q Draft · M Silenciar · F Rápido · ←/→ Cambiar sobre",
  },

  inspector: {
    modalTitle: "Inspector de telemetría en vivo",
    modalSubtitle:
      "Auditoría abierta de privacidad · 0 cookies · 0 terceros · ID anónimo solo en memoria",
    badgeThirdParty: "Peticiones a terceros: 0",
    badgeCookies: "Cookies: 0",
    badgeLocalTelemetry: "Telemetría local: 0 B",
    badgeSessionStatus: (mode) =>
      `Sesión: ${
        mode === "dry_run" ? "Simulación de revisión" : mode === "enabled" ? "Registro anónimo" : "Desactivado"
      }`,
    tablistAria: "Pestañas del inspector de telemetría",
    tabStream: (count) => `Flujo en vivo (${count})`,
    tabDebriefUnlocked: "Análisis y perfil",
    tabDebriefLocked: (opened, threshold) => `Perfil (${opened}/${threshold} sobres)`,
    tabPrivacy: "Privacidad y control",
    dryRunBannerTitle: "Modo revisión en solo lectura: envíos a red pausados",
    dryRunBannerDesc:
      "Abajo ves el formato exacto de los datos anónimos. Navegar no escribe nada en producción para preservar la muestra del estudio. Si deseas probar la respuesta del servidor, envía 1 lote aislado de prueba.",
    selfTestBtn: "Enviar 1 lote de autoprueba",
    selfTestSending: "Enviando...",
    selfTestOk: (status) => `Prueba correcta: HTTP ${status} (marcado con lab_override=true)`,
    selfTestErr: (status) => `Sin respuesta del servidor (HTTP ${status}; normal en vista estática)`,
    sidLabel: "ID de sesión en memoria (se borra al cerrar)",
    queueAndLayersLabel: (layerCount) => `Cola, capas activas (${layerCount}) y aislamiento`,
    queuedEventsLabel: "En cola",
    labOverrideExcluded: "excluido del estudio principal",
    recentBatchesTitle: "Últimos lotes enviados en JSON (últimos 20, transparencia total)",
    flushNowBtn: (queued) => `Enviar cola ahora (${queued})`,
    noBatchesNotice:
      "Aún no hay lotes enviados (se agrupan cada 15 eventos, cada 15 s o al cambiar de pestaña).",
    batchSummary: (status, httpStatus, eventCount) => {
      const label =
        status === "dry_run"
          ? "Simulación"
          : status === "sent"
            ? "Enviado"
            : status === "failed"
              ? "Fallido"
              : status;
      return `${label}${httpStatus ? ` · HTTP ${httpStatus}` : ""} · ${eventCount} ${
        eventCount === 1 ? "evento" : "eventos"
      }`;
    },
    fieldDocsSummary: "Glosario claro de campos (ver todos los campos de telemetría)",
    fieldAnnotations: {
      schema_v: "Versión del protocolo de telemetría (fija en 1)",
      app_v: "Versión de la aplicación web",
      exp_v: "Cohorte experimental vigente (línea base 2.0)",
      sid: "UUID v4 aleatorio solo en memoria (0 bytes en localStorage o cookies; se borra al cerrar)",
      is_reset_sid: "Indica si el usuario reinició manualmente su ID anónimo",
      lab_override: "Verdadero si se abrió el análisis anticipado, el sandbox o la vista de revisión",
      exp_arms: "Asignación sin estado FNV-1a (las probabilidades base permanecen 100% constantes)",
      ctx: "Etiquetas generales de entorno (solo estado de silencio; nunca volumen exacto ni huella)",
      t_rel_ms: "Milisegundos relativos desde la carga (sin hora de reloj para evitar correlación)",
      inter_pull_ms: "Milisegundos totales entre aperturas consecutivas (incluye animaciones)",
      decision_inter_pull_ms:
        "Latencia pura de decisión sin animación para medir el ritmo al acercarse la garantía",
      climax_hold_ms: "Tiempo admirando la carta destacada antes de pasar al resumen",
      all_dup_low: "Indica si la tanda colapsó al registro compacto de repetidas N/R",
      ssr_pity_before: "Contador de garantía SSR justo antes de abrir el sobre",
      ur_pity_before: "Contador de garantía UR justo antes de abrir (pausado en fondos con tope SSR)",
      end_trigger: "Motivo de pausa de sesión (sin sobres / tras garantía / tras UR / normal)",
    },
    debriefLockedTitle: (threshold) =>
      `El perfil conductual y el análisis se desbloquean en el sobre ${threshold}`,
    debriefLockedDesc: (opened) =>
      `Llevas ${opened} sobres abiertos. Para evitar sesgos de observación alrededor de tu primera garantía SSR, este módulo se desbloquea automáticamente en el máximo entre 22 sobres o 4 sobres después de tu primera SSR.`,
    debriefUnlockEarlyBtn:
      "Entendido · Desbloquear análisis y sandbox ahora (marca lab_override=true)",
    chapter1Title:
      "CAPÍTULO 01 · Tres dominios de la aleatoriedad (matemática clara sin estigmatizar la intuición)",
    domain1Title: "Dominio 1 · Sorteo independiente (cartas 1–34)",
    domain1Desc:
      "Antes de la zona de garantía creciente, cada carta es estrictamente independiente; una mala racha no altera la siguiente tirada base ni existen compensaciones ocultas.",
    domain2Title: "Dominio 2 · Actualización bayesiana (≥35 / ≥100)",
    domain2Desc:
      "A partir de 35/100 cartas, las reglas públicas suman +2.5% / +0.4% por carta. Sentir mayor expectativa al acercarse el tope es una actualización bayesiana racional.",
    domain3Title: "Dominio 3 · Varianza en muestras pequeñas y recuperación",
    domain3Desc:
      "Las rachas cortas responden a la varianza binomial normal; las colecciones breves aprovechan el efecto Ovsiankina de cierre tranquilo sin presionar con urgencia.",
    dim1Title: "Dimensión 1 · Ritual frente a eficiencia",
    archetypes: {
      ritualist: "Coleccionista ritual (disfruta rasgar a mano y revisar carta por carta)",
      balanced: "Explorador equilibrado (combina ritual táctil y buen ritmo)",
      efficiency_hunter: "Cazador eficiente (prefiere modo rápido y aperturas en lote)",
    },
    dim1Stats: (dragPct, fastSkipPct, medianSec) =>
      `Rasgado manual ${dragPct}% · Rápido/salto ${fastSkipPct}%${
        medianSec !== null ? ` · Decisión mediana ${medianSec} s` : ""
      }`,
    dim2Title: "Dimensión 2 · Gradiente de meta y punto medio (50%)",
    dim2Trend: (speedup, absPct) =>
      `Tu ritmo de decisión ${speedup ? "se aceleró" : "se desaceleró"} un ${absPct}% cerca de la garantía`,
    dim2Stats: (baseSec, nearSec, halfShiftPct) =>
      `Garantía baja ${baseSec} s vs. zona alta ${nearSec} s${
        halfShiftPct !== null
          ? ` · Cambio en la segunda mitad ${halfShiftPct > 0 ? "+" : ""}${halfShiftPct}%`
          : ""
      }`,
    dim2Collecting: "Reuniendo muestras (completa un ciclo de garantía)",
    dim2CollectingDesc:
      "Mide la latencia pura de decisión desde el sobre n.º 4, comparando primera y segunda mitad (corte en 25) y zona ≥35.",
    dim2SaturationWarn: (skipPct) =>
      `Aviso de saturación: saltaste el ${skipPct}% del tramo final. Buen momento para revisar tus colecciones o descansar.`,
    dim3Title: "Dimensión 3 · Respuesta al quedarse sin sobres",
    personas: {
      tactical_scout: "Ojeador táctico (recurre al Ojeo relámpago al quedarse sin sobres)",
      craft_alchemist: "Alquimista de forja (combina Suministros y Polvo con precisión)",
      sprint_opener: "Velocista de tiradas (prefiere lotes múltiples para avanzar rápido)",
      zen_collector: "Coleccionista sereno (completa su álbum a su propio ritmo)",
    },
    dim3Stats: (blitz, craftSupply, multiPull) =>
      `Ojeo ${blitz} · Suministros/Forja ${craftSupply} · Lotes ${multiPull}`,
    dim4Title: "Dimensión 4 · Probabilidad condicional exacta y valor Z",
    dim4ZScore: (zSigned, pct) => `Z = ${zSigned} (percentil ${pct}% de la distribución exacta)`,
    verdicts: {
      lucky: "Por encima de la expectativa matemática (buena racha)",
      within_expected: "Dentro de la variación aleatoria esperada",
      unlucky: "Por debajo de la expectativa (varianza normal, sin alteraciones)",
    },
    dim4Stats: (verdict, totalCards, ssrObs, ssrExp) =>
      `${verdict} · ${totalCards} cartas (SSR+ obtenidas ${ssrObs} / esperadas ${ssrExp})`,
    sandboxTitle:
      "Sandbox experimental ortogonal (prueba cada variante · las tasas reales nunca cambian)",
    sandboxLayers: {
      framing: {
        title: "Exp. 2 · Presentación de la garantía (cero diferencia de tasas)",
        subtitle:
          "Los umbrales reales son idénticos (SSR 35/50 · UR 100/150); solo cambia el marco visual del contador.",
        arms: {
          A_opaque: "Grupo A · Opaco (solo reglas, sin contador)",
          B_count_up: "Grupo B · Acumulado (N / 50 cartas)",
          C_countdown: "Grupo C · Cuenta regresiva (Faltan N)",
          D_dynamic_small_area: "Grupo D · Cambio al 50% (sandbox)",
        },
      },
      loop: {
        title: "Exp. 3 · Ciclos sin espera frente a temporizador (cero diferencia de tasas)",
        subtitle: "Compara Ojeo relámpago sin espera + Draft visible frente a espera estándar.",
        arms: {
          A_timer_gate: "Grupo A · Solo espera de suministros (control)",
          C_full_zero_deadtime: "Grupo C · Draft + Ojeo relámpago sin espera",
        },
      },
    },
    surveyTitle: "Encuesta anónima opcional de 1 pregunta (contrasta disfrute subjetivo)",
    surveyRatingLabel: "Satisfacción con el ritmo general (1–5):",
    surveyStopReasonLabel: "Si pararas ahora mismo, ¿cuál sería el motivo principal?",
    stopReasons: {
      curious_done: "Probé las mecánicas y quedé satisfecho",
      got_target: "Me salió el jugador que buscaba",
      no_packs: "Se me acabaron los sobres",
      time_up: "Solo tenía unos minutos libres",
      bored: "El ritmo se sintió lento o repetitivo",
    },
    surveySubmitBtn: "Enviar opinión anónima",
    privacyToggleTitle: "Telemetría anónima de investigación",
    privacyGpcNotice:
      "Se detectó señal Global Privacy Control (GPC): la telemetría está desactivada por defecto.",
    privacyToggleDesc:
      "Al desactivarla se detienen al instante todos los envíos (0 peticiones) sin afectar tu partida local.",
    privacySwitchOn: "Activa · Toca para pausar",
    privacySwitchOff: "Desactivada · Toca para activar",
    resetSidBtn: "Reiniciar ID en memoria (reasignar grupo)",
    downloadTelemetryBtn: "Descargar JSON de esta sesión",
    ethicsHeading: "Declaración de privacidad y límites éticos",
    ethicsBullets: [
      {
        strong: "100% gratuito y sin monetización: ",
        text: "Proyecto académico de diseño interactivo y UX; no incluye pagos, microtransacciones ni anuncios.",
      },
      {
        strong: "Cero rastreo entre sesiones ni escritura local de telemetría: ",
        text: "La telemetría usa solo un UUID v4 en memoria sin cookies, localStorage ni IndexedDB. El almacenamiento local guarda únicamente tu partida y preferencias (el volumen nunca se envía).",
      },
      {
        strong: "Cero datos personales identificables: ",
        text: "Sin cuentas, nombres, correos, huellas de dispositivo ni URLs de origen. Solo se registran milisegundos relativos y una fecha UTC aproximada en el servidor.",
      },
      {
        strong: "Compromiso estricto de honestidad matemática: ",
        text: "Los grupos experimentales modifican solo la presentación o los ciclos sin espera; nunca alteran las tasas reales por carta ni los umbrales de garantía.",
      },
      {
        strong: "Aviso para menores de 16 años: ",
        text: "Dirigido a público adulto y revisores de UX. Si tienes menos de 16 años, desactiva la telemetría anónima arriba o explora con autorización de un adulto responsable.",
      },
    ],
  },

  store: {
    navLocked: "Revelación en curso: termina de abrir este sobre antes de cambiar de sección.",
    noPacksStock: "No te quedan unidades de este sobre. Pasa por Suministros o juega un Ojeo relámpago.",
    noPacksEmpty: "No quedan sobres de este tipo. Elige otro sobre o visita Suministros.",
    ssrRelayToast: (dust) => `Relevo intermedio (25 cartas): +${dust} de polvo`,
    trophiesUnlockedToast: (count) =>
      `Desbloqueaste ${count} ${count === 1 ? "trofeo honesto" : "trofeos honestos"}`,
    levelUpToast: (level) => `¡Subiste a Nv.${level}! (+1 Sobre Base · +50 polvo)`,
    ultDraftClaimed: (handle, rarity, isNew) =>
      `Fichaste a ${handle} en Draft (${rarity}${isNew ? " · NUEVA" : ""})`,
    cdrBlitz: (min) => `Aceleración por Ojeo -${min} min`,
    cdrLoreRead: "Primera lectura de ficha -1 min",
    cdrFolioSeal: "Colección sellada -1 min",
    cdrRosterCascade: "Nueva sinergia de equipo -1 min",
    blitzDoneToast: ({ correct, total, packs, ult, dust, cdrMin }) => {
      const parts = [`Ojeo relámpago ${correct}/${total}`];
      if (packs > 0) parts.push(`+${packs} Sobre Base`);
      if (ult > 0) parts.push(`+${ult}% Ulti`);
      if (dust > 0) parts.push(`+${dust} polvo`);
      if (cdrMin > 0) parts.push(`-${cdrMin} min recarga`);
      return parts.join(" · ");
    },
    supplyPickToast: (packName) => `Reclamaste «${packName}» ×1`,
    supplyPinLocked: "Ranura fijada sin costo",
    supplyPinUnlocked: "Ranura liberada",
    restedClaimToast: (packName) => `Reclamaste «${packName}» ×1 de la reserva`,
    supplyRefreshPinned: "Se repusieron las otras 5 ranuras (tu ranura fijada sigue intacta)",
    supplyRefreshNormal: "Estantería repuesta con nuevos sobres",
    craftCardToast: (handle, rarity) => `¡Forjaste a ${handle} (${rarity})!`,
    craftPackToast: (packName) => `Canje exitoso: «${packName}» ×1`,
    voucherRedeemedToast: "Canjeaste 1 vale por un sobre temático ×1",
    wishlistAddedToast: "Añadida a tu lista de deseos (sin alterar tasas)",
    wishlistRemovedToast: "Quitada de tu lista de deseos",
    imprintStampedToast: (label) => `Sello «${label}» estampado en la carta`,
    folioSealedToast: (title) => `«${title}» sellada: nota del curador desbloqueada`,
    bookmarkSetToast: (label) => `Marcador guardado: ${label}`,
    rosterAirdropToast: (handle, slot) => `${handle} alineado en ${slot}`,
    rosterTrophyToast: "¡Trofeo desbloqueado: Equipo reunido!",
    fastModeLockedToast: "El modo rápido se desbloquea tras abrir 5 sobres o llegar a Nv.5.",
    gyroDeniedToast: "Permiso de giroscopio rechazado; se mantiene el modo estático.",
    gyroUnsupportedToast: "Este dispositivo no admite inclinación por giroscopio.",
    telemetryOnToast: "Telemetría anónima activada.",
    telemetryOffToast: "Telemetría desactivada (0 peticiones de red).",
    sidResetToast: "ID anónimo en memoria reiniciado y reasignado.",
    sandboxSwitchedToast: (armId) => `Sandbox cambiado a ${armId} (tasas reales intactas)`,
    surveyDryRunToast: "Simulación: respuesta guardada solo localmente (no enviada).",
    surveySubmittedToast: "¡Gracias por compartir tu opinión anónima!",
    saveResetToast: "Partida local reiniciada a los 6 sobres iniciales.",
    importCatalogNotReady: "El catálogo aún se está cargando; inténtalo de nuevo en un instante.",
    importSuccess: (ignoredCount, clampedCount) => {
      const notes: string[] = [];
      if (ignoredCount > 0) {
        notes.push(
          ignoredCount === 1
            ? "se omitió 1 ID inválido"
            : `se omitieron ${ignoredCount} IDs inválidos`,
        );
      }
      if (clampedCount > 0) {
        notes.push(
          clampedCount === 1
            ? "se ajustó 1 campo fuera de rango"
            : `se ajustaron ${clampedCount} campos fuera de rango`,
        );
      }
      return notes.length > 0
        ? `Partida importada (${notes.join(" y ")}).`
        : "¡Partida importada con éxito!";
    },
    importRejected: (code) => {
      switch (code) {
        case "INVALID_JSON":
          return "Error al importar: el texto no es un JSON válido.";
        case "UNSUPPORTED_VERSION":
          return "Error al importar: la versión del archivo es superior a la soportada.";
        case "NON_FINITE_NUMBER":
          return "Error al importar: el archivo contiene valores numéricos inválidos.";
        case "INVALID_FORMAT":
        default:
          return "Error al importar: la estructura del archivo está incompleta o no es válida.";
      }
    },
    errors: {
      supplyFailed: "No se pudo reclamar este espacio de suministros.",
      supplyPinFailed: "No se pudo actualizar el fijado de la ranura.",
      restedFailed: "No se pudo reclamar el sobre de descanso.",
      supplyRefreshFailed: "No se pudo reponer la estantería.",
      craftFailed: "Error al canjear o forjar.",
      voucherFailed: "No se pudo canjear el vale.",
      folioIncomplete: "Completa todas las cartas de esta colección antes de sellarla.",
      insufficientDust: (need) =>
        need ? `Polvo insuficiente (necesitas ${need}).` : "Polvo insuficiente.",
      insufficientPrisms: (need) =>
        need ? `Prismas insuficientes (necesitas ${need}).` : "Prismas insuficientes.",
      requiresLevel: (minLevel) => `Requiere alcanzar Nv.${minLevel}.`,
      allSsrOwned: "¡Ya tienes todas las cartas SSR del catálogo!",
      urAlreadyOwned: "Ya tienes esa UR; elige otra que aún no poseas.",
      noSupplyStacks: "Sin vales de reposición: espera la recarga o acelera con Ojeo relámpago.",
      supplyLockedLv2: "Suministros se desbloquea al llegar a Nv.2.",
      supplyRoundFull: "Ronda completa: repón la estantería para empezar otra.",
      supplyFinishFreePicks: "Reclama tus 2 elecciones gratis antes de reponer la estantería.",
      supplySlotAlreadyClaimed: "Esta ranura ya fue reclamada en la ronda actual.",
      noRestedVouchers: "Aún no hay sobres en tu reserva de descanso.",
      noThemeVouchers: "No tienes vales de sobre temático disponibles.",
    },
  },
};

export default messages;
