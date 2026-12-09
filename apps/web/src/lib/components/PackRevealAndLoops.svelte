<script lang="ts">
  import { onDestroy } from "svelte";
  import {
    DEFAULT_PACK_DEFINITIONS,
    PERSONAL_IMPRINT_TAGS,
    RARITY_ORDER,
    ULT_CHARGE_MAX,
    computeUltSetFitTag,
    resolveEffectiveOdds,
    type DrawnCardRecord,
    type PackDefinition,
    type PersonalImprintTag,
    type PlayerCard,
    type Rarity,
    type ScoutingBlitzAnswerInput,
  } from "@ow-pro-cards/core";
  import { EffectController } from "../audio-facade.js";
  import {
    ROLE_LABELS,
    formatHeroName,
    formatImprintLabel,
    formatSeasonLabel,
    formatSubRole,
    formatTeamName,
    formatUltSetFitTag,
    getAccessibleBadgePair,
    getPackName,
  } from "../format.js";
  import { TEST_IDS, i18n } from "../i18n/index.svelte.js";
  import { appStore } from "../store.svelte.js";
  import CardBackTopoSvg from "./CardBackTopoSvg.svelte";
  import CardFace from "./CardFace.svelte";
  import CardShowcase from "./CardShowcase.svelte";
  import PackFoilGraphic from "./PackFoilGraphic.svelte";

  const fsm = $derived(appStore.fsm);
  const committed = $derived(appStore.committed);
  const catalog = $derived(appStore.catalog);
  const features = $derived(appStore.features);

  const activePackDef = $derived<PackDefinition>(
    DEFAULT_PACK_DEFINITIONS.find(
      (p) => p.id === (fsm.batch?.packId ?? committed.selectedPackId),
    ) ?? DEFAULT_PACK_DEFINITIONS[0]!,
  );
  const activePackName = $derived(getPackName(activePackDef.id, activePackDef.name));
  const activePackOdds = $derived(
    catalog ? resolveEffectiveOdds(activePackDef, catalog) : null,
  );

  // =========================================================================
  // S1.5 Progressive Physical Foil Tear + Arknights-Inspired Volumetric Light
  // =========================================================================
  interface TearLightPalette {
    core: string;
    inner: string;
    mid: string;
    outer: string;
    leftWing: string;
    rightWing: string;
    emberHalo: string;
    beamScale: number;
    emberCount: number;
  }

  const TEAR_LIGHT_PALETTE: Readonly<Record<Rarity, TearLightPalette>> = {
    N: {
      core: "#FFFFFF",
      inner: "#E2E8F0",
      mid: "#94A3B8",
      outer: "#64748B",
      leftWing: "#CBD5E1",
      rightWing: "#94A3B8",
      emberHalo: "#CBD5E1",
      beamScale: 0.64,
      emberCount: 6,
    },
    R: {
      core: "#FFFFFF",
      inner: "#BAE6FD",
      mid: "#38BDF8",
      outer: "#0284C7",
      leftWing: "#7DD3FC",
      rightWing: "#0EA5E9",
      emberHalo: "#38BDF8",
      beamScale: 0.82,
      emberCount: 8,
    },
    SR: {
      core: "#FFFFFF",
      inner: "#E9D5FF",
      mid: "#C084FC",
      outer: "#9333EA",
      leftWing: "#D8B4FE",
      rightWing: "#A855F7",
      emberHalo: "#C084FC",
      beamScale: 0.96,
      emberCount: 11,
    },
    SSR: {
      core: "#FFFFFF",
      inner: "#FEF08A",
      mid: "#FBBF24",
      outer: "#EA580C",
      leftWing: "#FDE047",
      rightWing: "#F97316",
      emberHalo: "#F59E0B",
      beamScale: 1.08,
      emberCount: 14,
    },
    UR: {
      core: "#FFFFFF",
      inner: "#E0F7FF",
      mid: "#FDE047",
      outer: "#E879F9",
      leftWing: "#22D3EE",
      rightWing: "#E879F9",
      emberHalo: "#22D3EE",
      beamScale: 1.15,
      emberCount: 14,
    },
  };

  interface VolumetricRaySpec {
    id: number;
    b0: number;
    b1: number;
    topLeftX: number;
    topRightX: number;
    topY: number;
    weight: number;
    channel: "left" | "center" | "right";
  }

  // 7 volumetric upward-fanning light shafts anchored along the pack seam [266.7..533.3] at y=400
  const VOLUMETRIC_RAYS: readonly VolumetricRaySpec[] = [
    { id: 0, b0: 0.02, b1: 0.24, topLeftX: 82, topRightX: 238, topY: 72, weight: 0.62, channel: "left" },
    { id: 1, b0: 0.10, b1: 0.38, topLeftX: 174, topRightX: 330, topY: 36, weight: 0.80, channel: "left" },
    { id: 2, b0: 0.24, b1: 0.54, topLeftX: 266, topRightX: 416, topY: 18, weight: 0.95, channel: "center" },
    { id: 3, b0: 0.38, b1: 0.66, topLeftX: 332, topRightX: 472, topY: 10, weight: 1.0, channel: "center" },
    { id: 4, b0: 0.50, b1: 0.78, topLeftX: 388, topRightX: 540, topY: 22, weight: 0.92, channel: "center" },
    { id: 5, b0: 0.64, b1: 0.90, topLeftX: 472, topRightX: 628, topY: 42, weight: 0.78, channel: "right" },
    { id: 6, b0: 0.76, b1: 0.98, topLeftX: 560, topRightX: 716, topY: 76, weight: 0.60, channel: "right" },
  ];

  interface TearEmberSpec {
    id: number;
    xPct: number;
    dx: number;
    dy: number;
    size: number;
    delayU: number;
    spanU: number;
  }

  const TEAR_EMBERS: readonly TearEmberSpec[] = [
    { id: 0, xPct: 14, dx: -34, dy: -118, size: 3.2, delayU: 0.14, spanU: 0.56 },
    { id: 1, xPct: 26, dx: -16, dy: -164, size: 2.6, delayU: 0.20, spanU: 0.58 },
    { id: 2, xPct: 38, dx: -24, dy: -132, size: 3.4, delayU: 0.26, spanU: 0.54 },
    { id: 3, xPct: 48, dx: 8, dy: -188, size: 3.0, delayU: 0.32, spanU: 0.56 },
    { id: 4, xPct: 58, dx: 18, dy: -146, size: 2.8, delayU: 0.36, spanU: 0.54 },
    { id: 5, xPct: 72, dx: 32, dy: -124, size: 3.2, delayU: 0.42, spanU: 0.52 },
    { id: 6, xPct: 20, dx: -44, dy: -148, size: 2.4, delayU: 0.46, spanU: 0.48 },
    { id: 7, xPct: 84, dx: 42, dy: -142, size: 2.8, delayU: 0.48, spanU: 0.48 },
    { id: 8, xPct: 33, dx: -10, dy: -206, size: 2.5, delayU: 0.50, spanU: 0.46 },
    { id: 9, xPct: 64, dx: 24, dy: -194, size: 2.6, delayU: 0.52, spanU: 0.45 },
    { id: 10, xPct: 44, dx: -28, dy: -176, size: 3.5, delayU: 0.53, spanU: 0.44 },
    { id: 11, xPct: 54, dx: 30, dy: -172, size: 3.4, delayU: 0.54, spanU: 0.44 },
    { id: 12, xPct: 78, dx: 48, dy: -112, size: 2.4, delayU: 0.55, spanU: 0.42 },
    { id: 13, xPct: 10, dx: -48, dy: -96, size: 2.5, delayU: 0.55, spanU: 0.42 },
  ];

  function clamp01(v: number): number {
    return v <= 0 ? 0 : v >= 1 ? 1 : v;
  }

  let tearU = $state(0);
  let tearRafId: number | null = null;

  $effect(() => {
    if (tearRafId !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(tearRafId);
      tearRafId = null;
    }
    if (fsm.state !== "ANTICIPATING" || !fsm.batch) {
      tearU = 0;
      return;
    }
    const reduced = appStore.isReducedMotion();
    const durationMs = Math.max(160, appStore.activeAnticipationMs || 920);
    if (reduced || typeof requestAnimationFrame === "undefined") {
      tearU = 0.72;
      return;
    }
    const startTs = performance.now();
    tearU = 0.02;
    const tick = (now: number) => {
      const nextU = clamp01((now - startTs) / durationMs);
      tearU = nextU;
      if (nextU < 1 && appStore.fsm.state === "ANTICIPATING") {
        tearRafId = requestAnimationFrame(tick);
      } else {
        tearRafId = null;
      }
    };
    tearRafId = requestAnimationFrame(tick);
    return () => {
      if (tearRafId !== null && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(tearRafId);
        tearRafId = null;
      }
    };
  });

  // Synchronized 3-act progressive tear curves derived from tearU (0 -> 1)
  const tearMotion = $derived.by(() => {
    const u = tearU;
    const isReduced = appStore.isReducedMotion();
    const isMatte = Boolean(fsm.batch?.isAllDuplicateLowRarity);

    // Act 1: Progressive left -> right foil rip along dotted seam (u: 0.02 -> 0.56)
    const rawRip = clamp01((u - 0.02) / 0.54);
    const ripP = isReduced
      ? 1
      : rawRip < 0.5
        ? 2 * rawRip * rawRip
        : 1 - Math.pow(-2 * rawRip + 2, 2) / 2;

    // Act 1.5: Torn strip cleanly detaches & flicks away AFTER rip finishes (u: 0.56 -> 0.80)
    const rawDetach = clamp01((u - 0.56) / 0.24);
    const detachP = 1 - Math.pow(1 - rawDetach, 3);

    // Subtle cinematic exposure dip so white-hot slit light genuinely pops
    const vigIn = clamp01(u / 0.14);
    const vigOut = clamp01((1 - u) / 0.22);
    const vignetteOp = isMatte ? 0 : Math.min(vigIn, vigOut);

    // Incandescent slit core intensity along torn portion
    const slitIn = clamp01((ripP - 0.01) / 0.14);
    const slitOut = clamp01((1 - u) / 0.24);
    const slitGlow = isMatte ? slitIn * 0.45 : Math.min(slitIn, slitOut);

    // Traveling rip-head spark star (tracks moving rip point x = ripP * 100%)
    const headIn = clamp01((ripP - 0.01) / 0.08);
    const headOut = clamp01((0.64 - u) / 0.10);
    const ripHeadOp = isReduced || isMatte ? 0 : Math.min(headIn, headOut);

    // Volumetric god-ray fan pouring upward out of the opening mouth
    const rayBuild = clamp01((u - 0.06) / 0.48) * 0.82 + clamp01((u - 0.48) / 0.16) * 0.18;
    const rayFade = clamp01((1.02 - u) / 0.28);
    const rayOp = isMatte ? 0 : rayBuild * rayFade;

    // Arknights-inspired wide horizontal anamorphic light blade at rip completion
    const bladeIn = clamp01((u - 0.48) / 0.12);
    const bladeOut = clamp01((0.92 - u) / 0.22);
    const bladeOp = isMatte ? 0 : Math.min(bladeIn, bladeOut);
    const bladeScaleX = 0.24 + (1 - Math.pow(1 - bladeIn, 3)) * 0.76;

    // Lower pouch physical recoil at snap, then smooth drop & fade as card stands free
    const tensionY = ripP * 2;
    const snapRecoil = Math.sin(clamp01((u - 0.54) / 0.16) * Math.PI) * 7;
    const dropT = clamp01((u - 0.72) / 0.28);
    const dropEase = dropT * dropT;
    const pouchDropY = isReduced ? 0 : tensionY + snapRecoil + dropEase * 76;
    const pouchOp = isReduced ? 1 : 1 - clamp01((u - 0.74) / 0.24);
    const pouchLipGlow = isMatte ? 0 : clamp01((u - 0.20) / 0.34) * clamp01((0.90 - u) / 0.22);

    // Sealed card emerging smoothly UP out of the glowing torn mouth (u: 0.48 -> 0.94)
    const riseRaw = clamp01((u - 0.48) / 0.46);
    const riseEase = 1 - Math.pow(1 - riseRaw, 3);
    const cardOp = isMatte ? 0 : clamp01((u - 0.48) / 0.10);
    // Starts tucked just below the dotted seam (+22%), slides smoothly out above the glowing lip (-5%)
    const cardRiseY = isReduced ? 0 : 22 - riseEase * 27;
    const cardScale = isReduced ? 1 : 0.90 + riseEase * 0.10;

    // Peeling left flap hinged strictly at the traveling tear point (ripP * 100%, 100%)
    const peelAngle = 8 + ripP * 18 + detachP * 20;
    const peelTx = detachP * 54;
    const peelTy = -1 - ripP * 2 - detachP * 52;
    const peelOp = isReduced ? 0 : (ripP > 0.005 ? 1 - detachP : 0);

    return {
      u,
      ripP,
      detachP,
      vignetteOp,
      slitGlow,
      ripHeadOp,
      rayOp,
      bladeOp,
      bladeScaleX,
      pouchDropY,
      pouchOp,
      pouchLipGlow,
      cardOp,
      cardRiseY,
      cardScale,
      peelAngle,
      peelTx,
      peelTy,
      peelOp,
      isReduced,
    };
  });

  // =========================================================================
  // Single-Card Strictly Sequential Spotlight (Unified REVEALING + CLIMAX_HOLD)
  // =========================================================================
  const isSpotlightPhase = $derived(
    (fsm.state === "REVEALING" || fsm.state === "CLIMAX_HOLD") && fsm.batch !== null,
  );

  const viewPos = $derived.by(() => {
    const batch = fsm.batch;
    if (!batch || batch.highlightIndices.length === 0) return 0;
    if (fsm.state === "CLIMAX_HOLD") {
      if (fsm.climaxCardIndex !== null) {
        const idxPos = batch.highlightIndices.indexOf(fsm.climaxCardIndex);
        if (idxPos >= 0) return idxPos;
      }
      return batch.highlightIndices.length - 1;
    }
    if (appStore.activeSlowRoll) {
      const srPos = batch.highlightIndices.indexOf(appStore.activeSlowRoll.cardIndex);
      if (srPos >= 0) return srPos;
    }
    return Math.max(0, Math.min(appStore.revealCursorPos, batch.highlightIndices.length - 1));
  });

  const currentFocusCardIndex = $derived.by<number | null>(() => {
    const batch = fsm.batch;
    if (!batch || batch.highlightIndices.length === 0) return null;
    if (fsm.state === "CLIMAX_HOLD") {
      return fsm.climaxCardIndex ?? batch.highlightIndices[batch.highlightIndices.length - 1] ?? null;
    }
    return batch.highlightIndices[viewPos] ?? null;
  });

  const currentRecord = $derived.by<DrawnCardRecord | null>(() => {
    if (!fsm.batch || currentFocusCardIndex === null) return null;
    return fsm.batch.cards[currentFocusCardIndex] ?? null;
  });

  const isCurrentRevealed = $derived(
    fsm.state === "CLIMAX_HOLD" ||
      (currentFocusCardIndex !== null && Boolean(fsm.revealedMask[currentFocusCardIndex])),
  );

  // Pack-level max rarity & first sealed card for tear emergence
  const packMaxRarity = $derived<Rarity>(fsm.batch?.maxRarity ?? "N");
  const showPackAura = $derived(
    Boolean(fsm.batch) &&
      !fsm.batch?.isAllDuplicateLowRarity &&
      (fsm.state === "ANTICIPATING" ||
        fsm.state === "REVEALING" ||
        fsm.state === "CLIMAX_HOLD"),
  );

  const firstHighlightRecord = $derived.by<DrawnCardRecord | null>(() => {
    const batch = fsm.batch;
    if (!batch || batch.highlightIndices.length === 0) return null;
    const idx = batch.highlightIndices[0];
    return idx !== undefined ? (batch.cards[idx] ?? null) : null;
  });

  // Real-time zero-spoiler XP gained from ONLY already-flipped cards
  const revealedXpSoFar = $derived.by(() => {
    const batch = fsm.batch;
    if (!batch) return 0;
    if (fsm.state === "CLIMAX_HOLD") return batch.totalDeltaXp;
    let sum = 0;
    for (const idx of fsm.presented.revealedCardIndices) {
      sum += batch.cards[idx]?.deltaXp ?? 0;
    }
    return sum;
  });

  const hasNextUnflipped = $derived.by(() => {
    const batch = fsm.batch;
    if (!batch || fsm.state !== "REVEALING") return false;
    return batch.highlightIndices.some((idx) => !fsm.revealedMask[idx]);
  });

  function handleNextOrFlip(): void {
    const batch = fsm.batch;
    if (!batch || fsm.state !== "REVEALING") return;
    if (appStore.activeSlowRoll) {
      appStore.completeActiveSlowRollImmediately();
      return;
    }
    clearCardBackHover();
    resetSealedTilt();
    appStore.flipNextFocusCard();
  }

  // =========================================================================
  // S2 Card-Back Hover Shimmer (M08), 3D Sealed Tilt & 3D Flip Burst Choreography
  // =========================================================================
  let shimmerActiveKey = $state<string | null>(null);
  let shimmerTimer: ReturnType<typeof setTimeout> | null = null;

  let sealedTilting = $state(false);
  let sealedNx = $state(0);
  let sealedNy = $state(0);
  let sealedPx = $state("50%");
  let sealedPy = $state("35%");

  interface FlipBurstState {
    key: string;
    rarity: Rarity;
    seed: number;
    seqLabel: string;
  }
  let activeFlipBurst = $state<FlipBurstState | null>(null);
  let prevTrackedKey: string | null = null;
  let prevTrackedRevealed = false;
  const flipEffects = new EffectController();

  $effect(() => {
    const batch = fsm.batch;
    const idx = currentFocusCardIndex;
    const rec = currentRecord;
    const revealed = isCurrentRevealed;
    const active = isSpotlightPhase && batch !== null && idx !== null && rec !== null;

    if (!active) {
      prevTrackedKey = null;
      prevTrackedRevealed = false;
      activeFlipBurst = null;
      flipEffects.reset();
      return;
    }

    const key = `${batch.batchId}_${idx}`;
    if (prevTrackedKey === key && !prevTrackedRevealed && revealed) {
      if (!appStore.isReducedMotion()) {
        const seqLabel = `${String(viewPos + 1).padStart(2, "0")} / ${String(batch.highlightIndices.length).padStart(2, "0")}`;
        activeFlipBurst = {
          key,
          rarity: rec.card.rarity,
          seed: idx * 7 + 11,
          seqLabel,
        };
        flipEffects.reset();
        flipEffects.schedule(() => {
          activeFlipBurst = null;
        }, 520);
      }
    } else if (prevTrackedKey !== key) {
      activeFlipBurst = null;
      flipEffects.reset();
      resetSealedTilt();
    }

    prevTrackedKey = key;
    prevTrackedRevealed = revealed;
  });

  function onSealedPointerMove(e: PointerEvent): void {
    if (e.pointerType === "touch" || appStore.isReducedMotion()) return;
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    sealedNx = (x - 0.5) * 2;
    sealedNy = (y - 0.5) * 2;
    sealedPx = `${(x * 100).toFixed(1)}%`;
    sealedPy = `${(y * 100).toFixed(1)}%`;
    sealedTilting = true;
  }

  function resetSealedTilt(): void {
    sealedTilting = false;
    sealedNx = 0;
    sealedNy = 0;
    sealedPx = "50%";
    sealedPy = "35%";
  }

  function startCardBackHover(cardKey: string, rarity: PlayerCard["rarity"]): void {
    clearCardBackHover();
    shimmerTimer = setTimeout(() => {
      shimmerActiveKey = cardKey;
      appStore.triggerCardBackShimmer(cardKey, rarity);
    }, 120);
  }

  function clearCardBackHover(): void {
    if (shimmerTimer) {
      clearTimeout(shimmerTimer);
      shimmerTimer = null;
    }
    shimmerActiveKey = null;
  }

  // =========================================================================
  // S3 Climax Gyro Tilt & 1-Sec Sacralization (M13)
  // =========================================================================
  let gyroNx = $state(0);
  let gyroNy = $state(0);
  let imprintMenuOpen = $state(false);
  let justStampedCardId = $state<string | null>(null);
  let sacralizationReady = $state(false);
  const uiEffects = new EffectController();

  const climaxRecord = $derived.by<DrawnCardRecord | null>(() => {
    if (fsm.state !== "CLIMAX_HOLD" || !fsm.batch || fsm.climaxCardIndex === null) {
      return null;
    }
    return fsm.batch.cards[fsm.climaxCardIndex] ?? null;
  });

  const showSacralizationBar = $derived.by(() => {
    if (!climaxRecord || !sacralizationReady) return false;
    return (
      (climaxRecord.isNew &&
        (climaxRecord.card.rarity === "SSR" ||
          climaxRecord.card.rarity === "UR" ||
          climaxRecord.card.rarity === "SR")) ||
      appStore.completedFolioOnClimax !== null
    );
  });

  $effect(() => {
    const active = fsm.state === "CLIMAX_HOLD" && climaxRecord !== null;
    imprintMenuOpen = false;
    sacralizationReady = false;
    gyroNx = 0;
    gyroNy = 0;
    if (active) {
      uiEffects.reset();
      uiEffects.schedule(() => {
        sacralizationReady = true;
      }, appStore.isReducedMotion() ? 20 : 220);
    }
  });

  $effect(() => {
    if (
      fsm.state !== "CLIMAX_HOLD" ||
      !committed.preferences.gyroTiltEnabled ||
      appStore.isReducedMotion() ||
      typeof window === "undefined"
    ) {
      return;
    }
    const onOrient = (ev: DeviceOrientationEvent) => {
      if (ev.gamma === null || ev.beta === null) return;
      gyroNx = Math.max(-1, Math.min(1, ev.gamma / 28));
      gyroNy = Math.max(-1, Math.min(1, (ev.beta - 45) / 28));
    };
    window.addEventListener("deviceorientation", onOrient);
    return () => window.removeEventListener("deviceorientation", onOrient);
  });

  function applyImprint(cardId: string, tag: PersonalImprintTag): void {
    appStore.stampImprint(cardId, tag);
    justStampedCardId = cardId;
    imprintMenuOpen = false;
  }

  // =========================================================================
  // S5 3-Tier Progressive-Clue Scouting Blitz (EffectController-managed)
  // =========================================================================
  const blitzEffects = new EffectController();
  let blitzStep = $state(0);
  let blitzClueTier = $state<1 | 2 | 3>(1);
  let blitzReadLocked = $state(true);
  let blitzAnswers = $state<ScoutingBlitzAnswerInput[]>([]);
  let blitzFeedback = $state<{
    chosenIndex: 0 | 1 | 2 | 3;
    correct: boolean;
    snipeBonus: boolean;
    targetCardId: string;
    scoutNote: string;
  } | null>(null);

  function startBlitzQuestionTimers(): void {
    blitzEffects.reset();
    blitzClueTier = 1;
    blitzReadLocked = true;
    const session = appStore.blitzSession;
    if (!session) return;

    blitzEffects.schedule(() => {
      blitzReadLocked = false;
    }, session.minReadLockMs);

    blitzEffects.schedule(() => {
      if (blitzFeedback || !appStore.blitzSession) return;
      if (blitzClueTier < 2) {
        blitzClueTier = 2;
        appStore.playBlitzClueSound(2);
      }
    }, 2500);

    blitzEffects.schedule(() => {
      if (blitzFeedback || !appStore.blitzSession) return;
      if (blitzClueTier < 3) {
        blitzClueTier = 3;
        appStore.playBlitzClueSound(3);
      }
    }, 5000);
  }

  $effect(() => {
    const session = appStore.blitzSession;
    if (!session) {
      blitzEffects.reset();
      blitzStep = 0;
      blitzClueTier = 1;
      blitzReadLocked = true;
      blitzAnswers = [];
      blitzFeedback = null;
    } else {
      blitzStep = 0;
      blitzAnswers = [];
      blitzFeedback = null;
      startBlitzQuestionTimers();
    }
  });

  function revealNextBlitzClue(): void {
    if (blitzFeedback || blitzClueTier >= 3) return;
    const next = (blitzClueTier + 1) as 2 | 3;
    blitzClueTier = next;
    appStore.playBlitzClueSound(next);
  }

  function advanceBlitzAfterFeedback(nextAnswers: ScoutingBlitzAnswerInput[]): void {
    const session = appStore.blitzSession;
    if (!session) return;
    blitzEffects.reset();
    blitzFeedback = null;
    if (blitzStep + 1 < session.questions.length) {
      blitzStep += 1;
      startBlitzQuestionTimers();
    } else {
      appStore.finishScoutingBlitz(nextAnswers);
    }
  }

  function answerBlitz(optionIndex: 0 | 1 | 2 | 3): void {
    const session = appStore.blitzSession;
    if (!session || blitzFeedback || blitzReadLocked) return;
    const q = session.questions[blitzStep];
    if (!q) return;

    const correct = optionIndex === q.correctOptionIndex;
    const snipeBonus = correct && blitzClueTier === 1;
    const nextAnswers: ScoutingBlitzAnswerInput[] = [
      ...blitzAnswers,
      { chosenIndex: optionIndex, revealedTier: blitzClueTier },
    ];
    blitzAnswers = nextAnswers;
    blitzFeedback = {
      chosenIndex: optionIndex,
      correct,
      snipeBonus,
      targetCardId: q.targetCardId,
      scoutNote: q.scoutNote,
    };

    appStore.playBlitzAnswerSound(correct, snipeBonus);
    blitzEffects.reset();
    blitzEffects.schedule(() => {
      advanceBlitzAfterFeedback(nextAnswers);
    }, appStore.isReducedMotion() ? 650 : 1200);
  }

  function buildBlitzRadarPoints(stats: readonly number[]): string {
    const cx = 36;
    const cy = 36;
    const maxR = 28;
    return stats
      .map((val, i) => {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / 6;
        const r = maxR * Math.max(0.2, Math.min(1, val / 100));
        return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
      })
      .join(" ");
  }

  const summaryCards = $derived.by<DrawnCardRecord[]>(() => {
    const batch = fsm.batch;
    if (!batch) return [];
    if (batch.cardsDrawn < 6) return batch.cards;
    const highlightSet = new Set(batch.highlightIndices);
    const highlights = batch.cards.filter((_, i) => highlightSet.has(i));
    const rest = batch.cards.filter((_, i) => !highlightSet.has(i));
    return [...highlights, ...rest];
  });

  const goldenShowcaseCard = $derived.by<PlayerCard | null>(() => {
    if (appStore.sessionPeakCard) return appStore.sessionPeakCard;
    if (!catalog) return null;
    let best: PlayerCard | null = null;
    for (const [cid, cnt] of Object.entries(committed.collection)) {
      if (cnt <= 0) continue;
      const c = catalog.cardById.get(cid);
      if (!c) continue;
      if (
        !best ||
        RARITY_ORDER[c.rarity] > RARITY_ORDER[best.rarity] ||
        (RARITY_ORDER[c.rarity] === RARITY_ORDER[best.rarity] && c.ovr > best.ovr)
      ) {
        best = c;
      }
    }
    return best;
  });

  const showGoldenClosure = $derived(
    fsm.state === "IDLE" &&
      !appStore.ultDraft &&
      !appStore.blitzSession &&
      appStore.goldenShowcaseActive,
  );

  const SET_FIT_STYLE = {
    folio_complete: "bg-[#B84400] text-[#FFFFFF]",
    roster_upgrade: "bg-[#047857] text-[#FFFFFF]",
    wishlist: "bg-[#9A4D00] text-[#FFFFFF]",
    new_card: "bg-[#BE123C] text-[#FFFFFF]",
    duplicate_dust: "bg-[#EAE5DA] text-[#181B20]",
  } as const;

  onDestroy(() => {
    clearCardBackHover();
    flipEffects.dispose();
    uiEffects.dispose();
    blitzEffects.dispose();
    if (tearRafId !== null && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(tearRafId);
      tearRafId = null;
    }
  });
</script>

<!-- Shared 1:1 Sealed Collectible Card Back Interior (zero tap-prompt text; reused across tear emergence, idle sealed card, and 0->90deg flip ghost) -->
{#snippet sealedCardBackInterior(seed: number, uid: string, seqText: string, interactiveGloss: boolean)}
  <!-- Inner corner rarity radial aura wash -->
  <span class="sealed-inner-aura" aria-hidden="true"></span>

  <!-- 22-level organic topographic contours (zero spoiler text) -->
  <CardBackTopoSvg {seed} rarity="anonymous" {uid} />

  <!-- 4-corner breathing rarity energy lugs -->
  <span class="sealed-corner sealed-corner-tl" aria-hidden="true"></span>
  <span class="sealed-corner sealed-corner-tr" aria-hidden="true"></span>
  <span class="sealed-corner sealed-corner-bl" aria-hidden="true"></span>
  <span class="sealed-corner sealed-corner-br" aria-hidden="true"></span>

  {#if interactiveGloss}
    <!-- Mouse-reactive 2.2x specular-slip glossy foil sheen (zero mix-blend) -->
    <span class="sealed-gloss-layer" aria-hidden="true">
      <span class="sealed-gloss-ribbon"></span>
      <span class="sealed-gloss-spot"></span>
    </span>
  {/if}

  <!-- Top quiet archival imprint -->
  <span
    aria-hidden="true"
    class="relative z-10 max-w-full truncate px-3 pt-1 font-mono-num text-[11px] font-bold tracking-[0.22em] text-[#CBD5E1]/85"
  >
    {i18n.m.reveal.sealedArchiveHeader}
  </span>

  <!-- Center Swiss architectural archival emblem (zero tap-to-flip prompt text) -->
  <div
    aria-hidden="true"
    class="sealed-stamp-box relative z-10 my-auto flex w-[78%] flex-col items-center justify-center px-4 py-6 text-center"
  >
    <span class="sealed-lug sealed-lug-tl" aria-hidden="true"></span>
    <span class="sealed-lug sealed-lug-tr" aria-hidden="true"></span>
    <span class="sealed-lug sealed-lug-bl" aria-hidden="true"></span>
    <span class="sealed-lug sealed-lug-br" aria-hidden="true"></span>
    <span class="sealed-accent-bar mb-3 h-[2px] w-10 rounded-full" aria-hidden="true"></span>
    <span
      class="font-display text-[32px] font-extrabold leading-none tracking-[0.14em] text-[#F8FAFC]"
      style="padding-left:0.14em;"
    >
      {i18n.m.meta.brandMark}
    </span>
    {#if i18n.m.reveal.sealedSubBrand}
      <span
        class="mt-2 max-w-full truncate text-[11px] font-bold tracking-[0.16em] text-[#CBD5E1]/90"
        style="padding-left:0.16em;"
      >
        {i18n.m.reveal.sealedSubBrand}
      </span>
    {/if}
    <span class="mt-3 h-px w-12 bg-white/15" aria-hidden="true"></span>
  </div>

  <!-- Bottom quiet sequence stamp -->
  <span
    aria-hidden="true"
    class="relative z-10 px-3 pb-0.5 font-mono-num text-[11px] font-bold tracking-[0.2em] text-[#94A3B8]"
  >
    {seqText}
  </span>
{/snippet}

<!-- S7: Ult Draft (3-Pick-1 SR+ Spotlight — clean, no heavy wrapper) -->
{#if appStore.ultDraft && catalog}
  <div class="mx-auto flex w-full max-w-[780px] flex-col items-center gap-5 px-4 py-6">
    <div class="flex w-full items-center justify-between gap-2">
      <div>
        <h2 class="text-lg font-extrabold text-[#181B20]">{i18n.m.reveal.ultDraftTitle}</h2>
        <p class="mt-0.5 text-xs text-[#555C66]">{i18n.m.reveal.ultDraftSubtitle}</p>
      </div>
      <button
        type="button"
        onclick={() => appStore.deferUltDraft()}
        class="hit-target rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-4 py-1.5 text-xs font-bold text-[#474D57] hover:border-[#181B20]"
      >
        {i18n.m.reveal.ultDraftDefer}
      </button>
    </div>

    <div class="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
      {#each appStore.ultDraft.choices as card, idx (card.id)}
        {@const fitTag = computeUltSetFitTag(card, committed, catalog, appStore.folios)}
        <div class="flex flex-col items-center gap-2">
          <span
            class={`rounded-full px-2.5 py-0.5 font-mono-num text-[11px] font-bold ${SET_FIT_STYLE[fitTag.kind]}`}
          >
            {formatUltSetFitTag(fitTag)}
          </span>
          <CardFace
            {card}
            isNew={(committed.collection[card.id] ?? 0) === 0}
            ownedCount={committed.collection[card.id] ?? 0}
            imprintTag={committed.cardImprints[card.id] ?? null}
            onclick={() => appStore.claimUltDraft(idx as 0 | 1 | 2)}
          />
          <button
            type="button"
            onclick={() => appStore.claimUltDraft(idx as 0 | 1 | 2)}
            class="hit-target w-full rounded-full bg-[#181B20] py-2 text-xs font-bold text-[#F5F2EB] transition hover:bg-[#B84400]"
          >
            {i18n.m.reveal.ultDraftPick(card.handle)}
          </button>
        </div>
      {/each}
    </div>
  </div>
{/if}

<!-- S5: 3-Tier Progressive-Clue Scouting Blitz (ZERO rarity labels) -->
{#if appStore.blitzSession}
  {@const session = appStore.blitzSession}
  {@const q = session.questions[blitzStep]}
  {@const tierMeta = i18n.m.reveal.blitzTiers[session.tier]}
  {#if q}
    {@const teamBadge = getAccessibleBadgePair(q.clues.tier2.teamColors[0])}
    {@const isTargetWishlisted = committed.wishlistCardIds.includes(q.targetCardId)}
    <div class="mx-auto my-4 w-full max-w-[600px] rounded-2xl border border-[#181B20]/18 bg-[#FFFFFF] p-4 shadow-md sm:p-5">
      <div class="flex items-center justify-between gap-2 border-b border-[#181B20]/10 pb-3">
        <div>
          <span class="font-mono-num text-[11px] font-bold text-[#B84400]">
            {tierMeta.badge} · {i18n.m.reveal.blitzQuestionProgress(blitzStep + 1, session.questions.length)}
          </span>
          <h2 class="mt-0.5 text-base font-extrabold text-[#181B20]">
            {i18n.m.reveal.blitzTitle}
          </h2>
        </div>
        <button
          type="button"
          data-testid={TEST_IDS.blitzExit}
          onclick={() => (appStore.blitzSession = null)}
          class="hit-target rounded-full border border-[#181B20]/18 px-3.5 py-1.5 text-xs font-bold text-[#474D57] hover:bg-[#EAE5DA]"
        >
          {i18n.m.common.exit}
        </button>
      </div>

      <div class="mt-3 flex flex-col gap-2">
        <div class="flex min-h-[48px] flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F3EFE6] px-3 py-2 text-xs">
          <span class="font-mono-num font-bold text-[#181B20]">
            {q.clues.tier1.era} · {q.clues.tier1.region} · {formatSubRole(q.clues.tier1.subRole)}
          </span>
          <span class="font-mono-num text-[11px] font-semibold text-[#474D57]">
            {q.clues.tier1.signatureHeroes.map((h) => formatHeroName(h)).join(" / ")}
          </span>
        </div>

        <div class="flex min-h-[48px] items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs">
          {#if blitzClueTier >= 2 || blitzFeedback}
            <div class="flex flex-wrap items-center gap-1.5">
              <span
                class="rounded px-1.5 py-0.5 font-mono-num text-[11px] font-extrabold"
                style={`background-color:${teamBadge.bg};color:${teamBadge.fg};`}
              >
                {q.clues.tier2.teamCode}
              </span>
              <span class="font-bold text-[#181B20]">
                {formatTeamName(q.clues.tier2.teamCode, q.clues.tier2.teamName)} ({formatSeasonLabel(q.clues.tier2.seasonLabel)})
              </span>
              {#if q.clues.tier2.honors.length > 0}
                <span class="text-[11px] text-[#9A4D00]">· {q.clues.tier2.honors[0]}</span>
              {/if}
            </div>
          {:else}
            <span class="font-mono-num text-[11px] text-[#555C66]">
              {i18n.m.reveal.blitzClue2Pending}
            </span>
            <button
              type="button"
              onclick={revealNextBlitzClue}
              class="hit-target shrink-0 rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-3 py-1 text-[11px] font-semibold text-[#181B20]"
            >
              {i18n.m.reveal.blitzClue2Reveal}
            </button>
          {/if}
        </div>

        <div class="flex min-h-[68px] items-center justify-between gap-2.5 rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs">
          {#if blitzClueTier >= 3 || blitzFeedback}
            <svg viewBox="0 0 72 72" class="h-14 w-14 shrink-0" aria-hidden="true">
              <polygon points="36,8 60.2,22 60.2,50 36,64 11.8,50 11.8,22" fill="none" stroke="rgba(24,27,32,0.16)" stroke-width="1" />
              <polygon points={buildBlitzRadarPoints(q.clues.tier3.stats)} fill="rgba(184,68,0,0.18)" stroke="#B84400" stroke-width="1.6" />
            </svg>
            <p class="min-w-0 flex-1 text-xs leading-snug text-[#474D57]">
              {q.clues.tier3.redactedScoutNote}
            </p>
          {:else}
            <span class="font-mono-num text-[11px] text-[#555C66]">
              {i18n.m.reveal.blitzClue3Pending}
            </span>
            {#if blitzClueTier === 2}
              <button
                type="button"
                onclick={revealNextBlitzClue}
                class="hit-target shrink-0 rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-3 py-1 text-[11px] font-semibold text-[#181B20]"
              >
                {i18n.m.reveal.blitzClue3Reveal}
              </button>
            {/if}
          {/if}
        </div>
      </div>

      <!-- 2x2 Options Grid (ZERO rarity labels or rarity colors!) -->
      <div class="mt-3 grid grid-cols-2 gap-2">
        {#each q.options as opt, idx (opt.cardId)}
          {@const isChosen = blitzFeedback?.chosenIndex === idx}
          {@const isCorrectOpt = q.correctOptionIndex === idx}
          <button
            type="button"
            data-testid={TEST_IDS.blitzOption}
            disabled={blitzFeedback !== null || blitzReadLocked}
            onclick={() => answerBlitz(idx as 0 | 1 | 2 | 3)}
            class={`hit-target flex min-h-[56px] flex-col justify-center rounded-xl border-2 px-3 py-2 text-left transition ${
              blitzFeedback
                ? isCorrectOpt
                  ? "border-[#047857] bg-[#ECFDF5] text-[#047857]"
                  : isChosen
                    ? "border-[#8C6D56] bg-[#F5EFEA] text-[#6B4F3B]"
                    : "border-[#181B20]/12 bg-[#F3EFE6] text-[#555C66]"
                : blitzReadLocked
                  ? "cursor-wait border-[#181B20]/12 bg-[#F3EFE6] opacity-75"
                  : "border-[#181B20]/16 bg-[#F3EFE6] text-[#181B20] hover:border-[#B84400] hover:bg-[#FFFFFF]"
            }`}
          >
            <div class="flex items-center justify-between gap-1">
              <span class="truncate text-sm font-extrabold">{opt.handle}</span>
              <span class="shrink-0 font-mono-num text-[11px] font-semibold text-[#555C66]">{opt.country}</span>
            </div>
            <span class="font-mono-num text-[11px] text-[#474D57]">
              {opt.era} · {ROLE_LABELS[opt.primaryRole]}
            </span>
          </button>
        {/each}
      </div>

      {#if blitzFeedback}
        <div
          class={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
            blitzFeedback.correct
              ? "border-[#047857]/35 bg-[#ECFDF5] text-[#047857]"
              : "border-[#8C6D56]/45 bg-[#F5EFEA] text-[#6B4F3B]"
          }`}
        >
          <div class="min-w-0 flex-1">
            <strong>
              {blitzFeedback.correct
                ? blitzFeedback.snipeBonus
                  ? i18n.m.reveal.blitzSnipeCorrect
                  : i18n.m.reveal.blitzCorrect
                : i18n.m.reveal.blitzWrong(q.targetHandle)}
            </strong>
            <p class="mt-0.5 text-[11px] leading-snug text-[#474D57]">{blitzFeedback.scoutNote}</p>
          </div>
          <div class="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onclick={() => appStore.toggleWishlist(q.targetCardId)}
              class="hit-target rounded-full border border-[#181B20]/18 bg-[#FFFFFF] px-3 py-1 text-[11px] font-bold text-[#9A4D00]"
            >
              {isTargetWishlisted ? i18n.m.reveal.blitzWishlisted : i18n.m.reveal.blitzAddWishlist}
            </button>
            <button
              type="button"
              onclick={() => advanceBlitzAfterFeedback(blitzAnswers)}
              class="hit-target rounded-full bg-[#181B20] px-3.5 py-1 text-[11px] font-bold text-[#F5F2EB]"
            >
              {blitzStep + 1 < session.questions.length
                ? i18n.m.reveal.blitzNextQuestion
                : i18n.m.reveal.blitzFinish}
            </button>
          </div>
        </div>
      {/if}
    </div>
  {/if}
{/if}

<!-- =========================================================================
     PACK-LEVEL MAX-RARITY AMBIENT EDGE WASH (Organic Feathered Bounce Light)
     Zero hard 1-2px screen border — purely soft cosine-feathered perimeter light!
     ========================================================================= -->
{#if showPackAura}
  <div
    class={`pack-max-aura-frame aura-tier-${packMaxRarity} ${
      fsm.state === "ANTICIPATING" ? "aura-phase-tear" : "aura-phase-reveal"
    }`}
    data-pack-max-rarity={packMaxRarity}
    data-pack-aura-phase={fsm.state}
    aria-hidden="true"
  >
    <div class="pack-aura-curtains"></div>
  </div>
{/if}

<!-- =========================================================================
     S1.5: PROGRESSIVE FOIL TEAR + ARKNIGHTS-INSPIRED VOLUMETRIC SLIT LIGHT
     - Subtle cinematic exposure vignette so white-hot light genuinely glows
     - Real 2-layer progressive left->right tear along dotted perforation seam
     - Incandescent pure-white slit core + traveling 4-pt spark + god-ray fan
     - Wide anamorphic horizontal lens flare blade + rising sparks/embers
     - Sealed card slides cleanly UP out of the illuminated torn pouch mouth!
     ========================================================================= -->
{#if fsm.state === "ANTICIPATING" && fsm.batch}
  {@const batch = fsm.batch}
  {@const pal = TEAR_LIGHT_PALETTE[packMaxRarity]}
  {@const tm = tearMotion}
  {@const slitLeftX = 266.7}
  {@const slitWidthSvg = tm.ripP * 266.6}
  {@const ripHeadX = slitLeftX + slitWidthSvg}
  {@const slitCenterX = slitLeftX + slitWidthSvg * 0.5}
  {@const firstGlowRarity =
    firstHighlightRecord &&
    appStore.overloadCardIndex === batch.highlightIndices[0] &&
    firstHighlightRecord.overloadReversal &&
    !appStore.isReducedMotion()
      ? "SR"
      : (firstHighlightRecord?.card.rarity ?? packMaxRarity)}
  {@const activeEmbers = batch.isAllDuplicateLowRarity || tm.isReduced
    ? []
    : TEAR_EMBERS.slice(0, pal.emberCount)}

  <!-- Subtle cinematic exposure dip (lifts smoothly as card emerges into focus) -->
  {#if tm.vignetteOp > 0.005}
    <div
      class="tear-cinema-vignette"
      style={`opacity:${tm.vignetteOp.toFixed(3)};`}
      aria-hidden="true"
    ></div>
  {/if}

  <div
    class="tear-stage relative z-10 flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-4 py-6 select-none"
    style={`--tear-p:${tm.ripP.toFixed(4)};`}
    data-tear-stage="active"
    data-tear-progress={tm.ripP.toFixed(3)}
    data-pack-max-rarity={packMaxRarity}
  >
    <div
      class={`pack-reveal-hero-frame tear-pack-rig tear-rarity-${packMaxRarity}`}
      data-tear-pack={activePackDef.id}
      data-tear-max-rarity={packMaxRarity}
    >
      <!-- Inner metallic foil sleeve back wall revealed as the pouch opens -->
      <div
        class={`tear-inner-sleeve tear-sleeve-${packMaxRarity}`}
        style={`transform:translate3d(0,${tm.pouchDropY.toFixed(1)}px,0);opacity:${tm.pouchOp.toFixed(3)};`}
        aria-hidden="true"
      >
        <div
          class="tear-inner-glow"
          style={`opacity:${Math.max(0.2, tm.slitGlow).toFixed(3)};`}
        ></div>
      </div>

      <!-- Sealed card emerging cleanly UP out of the illuminated pouch mouth -->
      {#if !batch.isAllDuplicateLowRarity && tm.cardOp > 0.005}
        {@const tearSeqLabel = `01 / ${String(batch.highlightIndices.length).padStart(2, "0")}`}
        <div class="tear-card-emergence-slot" aria-hidden="true">
          <div
            class={`tear-rising-card sealed-rarity-${firstGlowRarity}`}
            style={`opacity:${tm.cardOp.toFixed(3)};transform:translate3d(0,${tm.cardRiseY.toFixed(2)}%,0) scale(${tm.cardScale.toFixed(3)});`}
          >
            <div class="tear-rising-rim"></div>
            <div class="tear-rising-body flex flex-col items-center justify-between p-5 text-center">
              {@render sealedCardBackInterior(
                (batch.highlightIndices[0] ?? 0) * 7 + 11,
                `tear-card-${batch.batchId}`,
                tearSeqLabel,
                false,
              )}
            </div>
          </div>
        </div>
      {/if}

      <!-- LAYER TOP: Synchronized 2-Piece Progressive Left-to-Right Foil Tear along Dotted Seam -->
      <div class="tear-top-slot" data-tear-part="top">
        <!-- (A) Unripped right portion: stays 100% locked flush on the dotted perforation line (kept in flow so seam never shifts!) -->
        <div
          class="tear-top-unripped"
          data-tear-segment="unripped"
          style={`clip-path:inset(0 0 0 ${(tm.ripP * 100).toFixed(2)}%);opacity:${tm.ripP >= 0.996 ? 0 : 1};`}
        >
          <PackFoilGraphic
            pack={activePackDef}
            size="hero"
            part="top"
            odds={activePackOdds}
            isTearing={false}
            tearProgress={0}
            showDynamicSheen={false}
          />
        </div>

        <!-- (B) Torn left flap: hinged directly at the moving rip head, peeling & curling upward -->
        {#if tm.peelOp > 0.005}
          <div
            class="tear-top-peeling"
            data-tear-segment="peeling"
            style={`clip-path:inset(0 ${((1 - tm.ripP) * 100).toFixed(2)}% 0 0);transform-origin:${(tm.ripP * 100).toFixed(2)}% 100%;transform:perspective(720px) translate3d(${tm.peelTx.toFixed(1)}px,${tm.peelTy.toFixed(1)}px,0) rotate(${tm.peelAngle.toFixed(2)}deg) rotateX(${(tm.ripP * 22).toFixed(1)}deg);opacity:${tm.peelOp.toFixed(3)};`}
          >
            <PackFoilGraphic
              pack={activePackDef}
              size="hero"
              part="top"
              odds={activePackOdds}
              isTearing={false}
              tearProgress={0}
              showDynamicSheen={false}
            />
            <!-- Specular underside light catch along the freshly torn foil edge -->
            <span
              class="tear-flap-edge-glint"
              style={`background:linear-gradient(90deg, ${pal.mid} 0%, #FFFFFF 75%, #FFFFFF 100%);opacity:${(tm.slitGlow * 0.9).toFixed(3)};`}
              aria-hidden="true"
            ></span>
          </div>
        {/if}
      </div>

      <!-- LAYER BACK-RAYS (z:10): Volumetric god-ray light fan backlighting the rising card & peeling strip -->
      <div
        class="tear-rays-seam"
        style={`transform:translate3d(0,${(tm.pouchDropY * 0.12).toFixed(1)}px,0);`}
        aria-hidden="true"
      >
        {#if tm.rayOp > 0.01}
          <svg
            viewBox="0 0 800 560"
            class="tear-volumetric-svg"
            overflow="visible"
            aria-hidden="true"
          >
            <defs>
              <!-- Generous userSpaceOnUse blur filter feathers ray sides into genuine atmospheric god-rays without clipping -->
              <filter id="tear-ray-soft" filterUnits="userSpaceOnUse" x="-180" y="-120" width="1160" height="700">
                <feGaussianBlur stdDeviation="16" />
              </filter>
              <filter id="tear-ray-core" filterUnits="userSpaceOnUse" x="-180" y="-120" width="1160" height="700">
                <feGaussianBlur stdDeviation="6.5" />
              </filter>

              <linearGradient id="tear-ray-left" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stop-color={pal.core} stop-opacity="0.72" />
                <stop offset="16%" stop-color={pal.leftWing} stop-opacity="0.48" />
                <stop offset="46%" stop-color={pal.leftWing} stop-opacity="0.16" />
                <stop offset="76%" stop-color={pal.outer} stop-opacity="0.03" />
                <stop offset="100%" stop-color={pal.outer} stop-opacity="0" />
              </linearGradient>

              <linearGradient id="tear-ray-center" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stop-color={pal.core} stop-opacity="0.82" />
                <stop offset="18%" stop-color={pal.inner} stop-opacity="0.52" />
                <stop offset="48%" stop-color={pal.mid} stop-opacity="0.18" />
                <stop offset="78%" stop-color={pal.outer} stop-opacity="0.03" />
                <stop offset="100%" stop-color={pal.outer} stop-opacity="0" />
              </linearGradient>

              <linearGradient id="tear-ray-right" x1="0%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stop-color={pal.core} stop-opacity="0.72" />
                <stop offset="16%" stop-color={pal.rightWing} stop-opacity="0.48" />
                <stop offset="46%" stop-color={pal.rightWing} stop-opacity="0.16" />
                <stop offset="76%" stop-color={pal.outer} stop-opacity="0.03" />
                <stop offset="100%" stop-color={pal.outer} stop-opacity="0" />
              </linearGradient>
            </defs>

            <!-- Outer atmospheric volumetric god-ray fan (silky feathered lateral edges) -->
            <g opacity={(tm.rayOp * pal.beamScale).toFixed(3)} filter="url(#tear-ray-soft)">
              {#each VOLUMETRIC_RAYS as ray (ray.id)}
                {@const rayReveal = clamp01((tm.ripP - ray.b0) / Math.max(0.08, ray.b1 - ray.b0))}
                {#if rayReveal > 0.01}
                  {@const x0 = slitLeftX + ray.b0 * 266.6}
                  {@const x1 = slitLeftX + Math.min(tm.ripP, ray.b1) * 266.6}
                  <polygon
                    points={`${x0.toFixed(1)},402 ${x1.toFixed(1)},402 ${ray.topRightX},${ray.topY} ${ray.topLeftX},${ray.topY}`}
                    fill={`url(#tear-ray-${ray.channel})`}
                    opacity={(rayReveal * ray.weight * 0.92).toFixed(3)}
                  />
                {/if}
              {/each}
            </g>

            <!-- Subtle luminous inner shaft highlights for directional light depth -->
            <g opacity={(tm.rayOp * pal.beamScale * 0.42).toFixed(3)} filter="url(#tear-ray-core)">
              {#each VOLUMETRIC_RAYS as ray (ray.id)}
                {@const rayReveal = clamp01((tm.ripP - ray.b0) / Math.max(0.08, ray.b1 - ray.b0))}
                {#if rayReveal > 0.01}
                  {@const x0 = slitLeftX + ray.b0 * 266.6}
                  {@const x1 = slitLeftX + Math.min(tm.ripP, ray.b1) * 266.6}
                  {@const bxMid = (x0 + x1) * 0.5}
                  {@const txMid = (ray.topLeftX + ray.topRightX) * 0.5}
                  {@const halfB = Math.max(4, (x1 - x0) * 0.28)}
                  {@const halfT = (ray.topRightX - ray.topLeftX) * 0.22}
                  <polygon
                    points={`${(bxMid - halfB).toFixed(1)},400 ${(bxMid + halfB).toFixed(1)},400 ${(txMid + halfT).toFixed(1)},${ray.topY + 34} ${(txMid - halfT).toFixed(1)},${ray.topY + 34}`}
                    fill={`url(#tear-ray-${ray.channel})`}
                    opacity={(rayReveal * ray.weight).toFixed(3)}
                  />
                {/if}
              {/each}
            </g>
          </svg>
        {/if}
      </div>

      <!-- LAYER SEAM (z:24): Incandescent Slit Core, Rip-Head Star, Climax Anamorphic Blade & Embers -->
      <div
        class={`tear-fissure-seam tear-fissure-${packMaxRarity}`}
        style={`--ember-halo:${pal.emberHalo};transform:translate3d(0,${(tm.pouchDropY * 0.16).toFixed(1)}px,0);`}
        aria-hidden="true"
      >
        <!-- Unified high-res optical SVG strictly aligned with dotted seam at y=400, x=[266.7..533.3] -->
        <svg
          viewBox="0 0 800 560"
          class="tear-volumetric-svg"
          overflow="visible"
          aria-hidden="true"
        >
          <defs>
            <!-- Soft feathered filter for plasma streak & optical bloom (zero flat bar edges) -->
            <filter id="tear-flare-blur" filterUnits="userSpaceOnUse" x="-260" y="280" width="1320" height="240">
              <feGaussianBlur stdDeviation="4.5" />
            </filter>
            <filter id="tear-slit-blur" filterUnits="userSpaceOnUse" x="180" y="340" width="440" height="120">
              <feGaussianBlur stdDeviation="3.5" />
            </filter>

            <!-- Soft feathered mouth aura (cosine falloff to 0% well inside radius — ZERO hard oval!) -->
            <radialGradient id="tear-mouth-rad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color={pal.core} stop-opacity="0.72" />
              <stop offset="22%" stop-color={pal.inner} stop-opacity="0.46" />
              <stop offset="50%" stop-color={pal.mid} stop-opacity="0.18" />
              <stop offset="76%" stop-color={pal.outer} stop-opacity="0.04" />
              <stop offset="100%" stop-color={pal.outer} stop-opacity="0" />
            </radialGradient>

            <!-- Incandescent slit horizontal feather gradients (zero abrupt end-cap cutoff) -->
            <linearGradient id="tear-slit-white" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
              <stop offset="10%" stop-color="#FFFFFF" stop-opacity="1" />
              <stop offset="90%" stop-color="#FFFFFF" stop-opacity="1" />
              <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
            </linearGradient>

            <linearGradient id="tear-slit-plasma" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color={pal.leftWing} stop-opacity="0" />
              <stop offset="14%" stop-color={pal.leftWing} stop-opacity="0.88" />
              <stop offset="50%" stop-color={pal.inner} stop-opacity="1" />
              <stop offset="86%" stop-color={pal.rightWing} stop-opacity="0.88" />
              <stop offset="100%" stop-color={pal.rightWing} stop-opacity="0" />
            </linearGradient>

            <!-- Rip-head optical star & needle gradients -->
            <radialGradient id="tear-head-rad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="1" />
              <stop offset="22%" stop-color={pal.inner} stop-opacity="0.72" />
              <stop offset="54%" stop-color={pal.mid} stop-opacity="0.22" />
              <stop offset="100%" stop-color={pal.outer} stop-opacity="0" />
            </radialGradient>

            <linearGradient id="tear-needle-h" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color={pal.mid} stop-opacity="0" />
              <stop offset="20%" stop-color={pal.inner} stop-opacity="0.25" />
              <stop offset="40%" stop-color="#FFFFFF" stop-opacity="0.85" />
              <stop offset="50%" stop-color="#FFFFFF" stop-opacity="1" />
              <stop offset="60%" stop-color="#FFFFFF" stop-opacity="0.85" />
              <stop offset="80%" stop-color={pal.inner} stop-opacity="0.25" />
              <stop offset="100%" stop-color={pal.mid} stop-opacity="0" />
            </linearGradient>

            <linearGradient id="tear-needle-v" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color={pal.mid} stop-opacity="0" />
              <stop offset="25%" stop-color={pal.inner} stop-opacity="0.35" />
              <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.95" />
              <stop offset="75%" stop-color={pal.inner} stop-opacity="0.35" />
              <stop offset="100%" stop-color={pal.mid} stop-opacity="0" />
            </linearGradient>

            <!-- Climax wide horizontal anamorphic lens flare gradients (cosine-eased to 0% well before tips!) -->
            <linearGradient id="tear-blade-plasma" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color={pal.leftWing} stop-opacity="0" />
              <stop offset="14%" stop-color={pal.leftWing} stop-opacity="0.06" />
              <stop offset="30%" stop-color={pal.leftWing} stop-opacity="0.34" />
              <stop offset="43%" stop-color={pal.inner} stop-opacity="0.78" />
              <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.98" />
              <stop offset="57%" stop-color={pal.inner} stop-opacity="0.78" />
              <stop offset="70%" stop-color={pal.rightWing} stop-opacity="0.34" />
              <stop offset="86%" stop-color={pal.rightWing} stop-opacity="0.06" />
              <stop offset="100%" stop-color={pal.rightWing} stop-opacity="0" />
            </linearGradient>

            <linearGradient id="tear-blade-white" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0" />
              <stop offset="18%" stop-color="#FFFFFF" stop-opacity="0.06" />
              <stop offset="34%" stop-color="#FFFFFF" stop-opacity="0.44" />
              <stop offset="50%" stop-color="#FFFFFF" stop-opacity="1" />
              <stop offset="66%" stop-color="#FFFFFF" stop-opacity="0.44" />
              <stop offset="82%" stop-color="#FFFFFF" stop-opacity="0.06" />
              <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
            </linearGradient>

            <radialGradient id="tear-anamorphic-rad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.76" />
              <stop offset="22%" stop-color={pal.inner} stop-opacity="0.44" />
              <stop offset="52%" stop-color={pal.mid} stop-opacity="0.14" />
              <stop offset="78%" stop-color={pal.outer} stop-opacity="0.03" />
              <stop offset="100%" stop-color={pal.outer} stop-opacity="0" />
            </radialGradient>
          </defs>

          <!-- 1. Soft feathered incandescent mouth glow centered on the torn segment -->
          {#if tm.slitGlow > 0.01 && slitWidthSvg > 2}
            <ellipse
              cx={slitCenterX.toFixed(1)}
              cy="400"
              rx={(58 + slitWidthSvg * 0.52).toFixed(1)}
              ry={(36 + tm.rayOp * 44).toFixed(1)}
              fill="url(#tear-mouth-rad)"
              opacity={(tm.slitGlow * 0.82 * pal.beamScale).toFixed(3)}
            />
          {/if}

          <!-- 3. Blazing white-hot slit core + feathered plasma sheath strictly inside torn dotted seam -->
          {#if tm.slitGlow > 0.01 && slitWidthSvg > 1}
            <g opacity={tm.slitGlow.toFixed(3)}>
              <rect
                x={(slitLeftX - 4).toFixed(1)}
                y="393"
                width={(slitWidthSvg + 8).toFixed(1)}
                height="14"
                rx="7"
                fill="url(#tear-slit-plasma)"
                opacity="0.68"
                filter="url(#tear-slit-blur)"
              />
              <polygon
                points={`${slitLeftX.toFixed(1)},400 ${slitCenterX.toFixed(1)},397.8 ${ripHeadX.toFixed(1)},400 ${slitCenterX.toFixed(1)},402.2`}
                fill="url(#tear-slit-white)"
              />
            </g>
          {/if}

          <!-- 4. Climax Arknights-style tapered optical anamorphic lens flare (ZERO flat bar edges or blunt cutoffs!) -->
          {#if tm.bladeOp > 0.01}
            <g
              opacity={tm.bladeOp.toFixed(3)}
              transform={`translate(400 400) scale(${tm.bladeScaleX.toFixed(3)} 1) translate(-400 -400)`}
            >
              <!-- Wide soft optical bloom ellipse -->
              <ellipse
                cx="400"
                cy="400"
                rx="490"
                ry="32"
                fill="url(#tear-anamorphic-rad)"
                opacity={(0.76 * pal.beamScale).toFixed(3)}
              />
              <!-- Feathered tapered plasma spindle (pinches to 0px height & 0% opacity at tips) -->
              <polygon
                points="-140,400 400,390.5 940,400 400,409.5"
                fill="url(#tear-blade-plasma)"
                opacity="0.86"
                filter="url(#tear-flare-blur)"
              />
              <!-- Crisp incandescent white-hot optical needle pinching invisibly to razor tips -->
              <polygon
                points="-90,400 400,397.6 890,400 400,402.4"
                fill="url(#tear-blade-white)"
              />
            </g>
          {/if}

          <!-- 5. Traveling rip-head white-hot optical spark star + tapered needles -->
          {#if tm.ripHeadOp > 0.01}
            <g opacity={tm.ripHeadOp.toFixed(3)}>
              <circle cx={ripHeadX.toFixed(1)} cy="400" r="40" fill="url(#tear-head-rad)" />
              <polygon
                points={`${(ripHeadX - 120).toFixed(1)},400 ${ripHeadX.toFixed(1)},398.2 ${(ripHeadX + 120).toFixed(1)},400 ${ripHeadX.toFixed(1)},401.8`}
                fill="url(#tear-needle-h)"
              />
              <polygon
                points={`${ripHeadX.toFixed(1)},364 ${(ripHeadX + 1.6).toFixed(1)},400 ${ripHeadX.toFixed(1)},436 ${(ripHeadX - 1.6).toFixed(1)},400`}
                fill="url(#tear-needle-v)"
              />
              <polygon
                points={`${ripHeadX.toFixed(1)},385 ${(ripHeadX + 4.5).toFixed(1)},396 ${(ripHeadX + 16).toFixed(1)},400 ${(ripHeadX + 4.5).toFixed(1)},404 ${ripHeadX.toFixed(1)},415 ${(ripHeadX - 4.5).toFixed(1)},404 ${(ripHeadX - 16).toFixed(1)},400 ${(ripHeadX - 4.5).toFixed(1)},396`}
                fill="#FFFFFF"
              />
            </g>
          {/if}
        </svg>

        <!-- 6. Delicate rising incandescent white-core sparks / embers -->
        {#each activeEmbers as emb (emb.id)}
          {@const ep = clamp01((tm.u - emb.delayU) / emb.spanU)}
          {#if ep > 0.01 && ep < 0.99}
            {@const eEase = 1 - Math.pow(1 - ep, 2)}
            {@const eOp = Math.sin(ep * Math.PI)}
            {@const eScale = 0.55 + Math.sin(ep * Math.PI) * 0.65}
            <span
              class="tear-ember"
              style={`left:${emb.xPct}%;--emb-s:${emb.size}px;opacity:${eOp.toFixed(3)};transform:translate3d(${(emb.dx * eEase).toFixed(1)}px,${(emb.dy * eEase).toFixed(1)}px,0) scale(${eScale.toFixed(2)});`}
            ></span>
          {/if}
        {/each}
      </div>

      <!-- LAYER BODY: Lower foil pouch front (occludes rising card until it clears the glowing lip!) -->
      <div
        class="tear-body-wrapper"
        data-tear-part="body"
        style={`transform:translate3d(0,${tm.pouchDropY.toFixed(1)}px,0);opacity:${tm.pouchOp.toFixed(3)};`}
      >
        <!-- Crisp top-lip catchlight reflecting light pouring out of the torn mouth -->
        {#if tm.pouchLipGlow > 0.01}
          <span
            class="tear-pouch-lip-light"
            style={`opacity:${tm.pouchLipGlow.toFixed(3)};background:linear-gradient(90deg, transparent 0%, ${pal.leftWing} 14%, #FFFFFF 50%, ${pal.rightWing} 86%, transparent 100%);`}
            aria-hidden="true"
          ></span>
        {/if}
        <PackFoilGraphic
          pack={activePackDef}
          size="hero"
          part="body"
          odds={activePackOdds}
          showDynamicSheen={false}
        />
      </div>
    </div>
  </div>

<!-- =========================================================================
     S2 + S3: UNIFIED STRICTLY-SEQUENTIAL 1-BY-1 REVEAL & CLIMAX SPOTLIGHT
     - Persistent max-rarity edge aura around stage
     - Unflipped card: unmistakable always-visible breathing rarity glow + 3D tilt
     - Crisp 3D Y-axis card flip (0 -> 90 -> 180deg) + rarity burst into CardShowcase
     - Zero #2/#3 jumper pills, zero "全部跳过" button
     - Responsive "下一张": RIGHT of card on desktop/landscape, BELOW on portrait mobile
     ========================================================================= -->
{:else if isSpotlightPhase && fsm.batch && currentFocusCardIndex !== null && currentRecord}
  {@const batch = fsm.batch}
  {@const totalFocus = batch.highlightIndices.length}
  {@const slowRoll =
    fsm.state === "REVEALING" && appStore.activeSlowRoll?.cardIndex === currentFocusCardIndex
      ? appStore.activeSlowRoll
      : null}
  {@const cardKey = `${batch.batchId}_${currentFocusCardIndex}`}
  {@const seqLabel = `${String(viewPos + 1).padStart(2, "0")} / ${String(totalFocus).padStart(2, "0")}`}
  {@const isClimax = fsm.state === "CLIMAX_HOLD"}
  {@const remainingSamePack = committed.inventory[batch.packId] ?? 0}
  {@const displayGlowRarity =
    appStore.overloadCardIndex === currentFocusCardIndex &&
    currentRecord.overloadReversal &&
    !appStore.isReducedMotion()
      ? "SR"
      : currentRecord.card.rarity}
  {@const isFlipAnimating = activeFlipBurst?.key === cardKey}

  <div
    class="reveal-stage relative z-10 flex min-h-[100dvh] w-full flex-col items-center justify-between px-4 py-3.5 sm:px-8 sm:py-5"
    data-pack-max-rarity={packMaxRarity}
  >
    <!-- Top Corner Minimal Status Strip (Pack name + non-interactive progress on left | live XP on right) -->
    <div class="relative z-20 flex w-full max-w-[1040px] items-start justify-between gap-3">
      <div class="flex flex-col gap-1.5">
        <div class="flex items-center gap-2 text-xs font-extrabold text-[#181B20]">
          <span>{activePackName}</span>
          {#if batch.batchPacks > 1}
            <span class="font-mono-num text-[#555C66]">×{batch.batchPacks}</span>
          {/if}
          <span class="font-mono-num text-[11px] font-bold text-[#555C66]">
            {viewPos + 1} / {totalFocus}
          </span>
        </div>
        <!-- Quiet non-interactive sequence progress dots (strictly 1-by-1, zero jumping!) -->
        <div
          class="flex items-center gap-1"
          role="status"
          aria-label={i18n.m.reveal.revealProgressAria(viewPos + 1, totalFocus)}
        >
          {#each batch.highlightIndices as cIdx, pIdx (cIdx)}
            {@const done = isClimax || Boolean(fsm.revealedMask[cIdx])}
            <span
              class={`progress-pip h-1.5 rounded-full ${
                pIdx === viewPos
                  ? "w-5 bg-[#181B20]"
                  : done
                    ? "w-1.5 bg-[#181B20]/55"
                    : "w-1.5 bg-[#181B20]/20"
              }`}
              aria-hidden="true"
            ></span>
          {/each}
        </div>
      </div>

      <div class="flex items-center gap-2">
        {#if revealedXpSoFar > 0}
          <span class="rounded-full bg-[#181B20] px-3 py-1 font-mono-num text-xs font-bold text-[#F5F2EB] shadow-xs">
            +{revealedXpSoFar} {i18n.m.meta.xpUnit}
          </span>
        {/if}
      </div>
    </div>

    <!-- MAIN ARENA: Card Dead-Center | Primary Action Rail on RIGHT (desktop) or BELOW (portrait mobile) -->
    <div class="reveal-main-arena relative z-10">
      <!-- CENTER COLUMN: Single Spotlight Card (Sealed / Slow-Roll / Revealed CardShowcase) -->
      <div class="reveal-card-column flex flex-col items-center gap-2.5">
        <div class="reveal-card-slot relative flex w-full justify-center">
          {#if isCurrentRevealed}
            <!-- Single non-strobing rarity flash burst at 90deg flip crossing -->
            {#if isFlipAnimating && activeFlipBurst}
              <div
                class={`flip-rarity-burst flip-burst-${activeFlipBurst.rarity}`}
                aria-hidden="true"
              ></div>

              <!-- Ghost unflipped card back completing 0deg -> 90deg flip-out (1:1 shared snippet parity!) -->
              <div
                class={`flip-ghost-back sealed-rarity-${displayGlowRarity}`}
                data-flip-ghost="true"
                aria-hidden="true"
              >
                <div class="sealed-rim-border"></div>
                <div class="sealed-card-face-inner flex flex-col items-center justify-between p-5 text-center">
                  {@render sealedCardBackInterior(
                    activeFlipBurst.seed,
                    `flip-ghost-${currentFocusCardIndex}`,
                    activeFlipBurst.seqLabel,
                    false,
                  )}
                </div>
              </div>
            {/if}

            {#key currentRecord.cardId + "_" + currentFocusCardIndex}
              <div
                class={`flex w-full justify-center ${
                  isFlipAnimating ? "anim-card-flip-in" : "anim-card-enter"
                }`}
              >
                <CardShowcase
                  card={currentRecord.card}
                  isNew={currentRecord.isNew}
                  imprintTag={committed.cardImprints[currentRecord.cardId] ?? null}
                  animateImprint={justStampedCardId === currentRecord.cardId}
                  externalTiltNx={isClimax ? gyroNx : 0}
                  externalTiltNy={isClimax ? gyroNy : 0}
                  badgeNote={
                    currentRecord.triggeredPity !== "none"
                      ? currentRecord.triggeredPity === "starter_guarantee"
                        ? i18n.m.reveal.pityStarterBadge
                        : i18n.m.reveal.pityTriggeredBadge
                      : currentRecord.deltaPrisms > 0
                        ? i18n.m.reveal.prismGainBadge(currentRecord.deltaPrisms)
                        : currentRecord.deltaDust > 0
                          ? i18n.m.reveal.dustGainBadge(currentRecord.deltaDust)
                          : undefined
                  }
                  onInspectFull={() => appStore.openModal({ kind: "card", card: currentRecord.card })}
                />
              </div>
            {/key}
          {:else if slowRoll}
            <!-- M10 Slow-Roll / M11 Honest 18% Overload Fracture on Single Spotlight Card -->
            {@const showPurpleMask = slowRoll.isOverload && !slowRoll.overloadCracked}
            {@const slowRollGlowRarity = showPurpleMask ? "SR" : currentRecord.card.rarity}
            <div
              class={`sealed-card-shell sealed-rarity-${slowRollGlowRarity} w-full`}
              data-card-rarity={slowRollGlowRarity}
              data-rarity-glow="always-visible"
            >
              <div class="sealed-outer-aura" aria-hidden="true"></div>
              <div class="sealed-rim-border" aria-hidden="true"></div>
              <button
                type="button"
                onclick={() => appStore.completeActiveSlowRollImmediately()}
                class={`hit-target slowroll-card-btn relative z-10 flex aspect-[2/3] w-full flex-col justify-between overflow-hidden rounded-[18px] p-6 text-left ${
                  showPurpleMask ? "anim-overload-tremor" : ""
                }`}
              >
                {#if slowRoll.stage === 3}
                  <span class="anim-foil-blade" aria-hidden="true"></span>
                {/if}

                {#if slowRoll.isOverload && slowRoll.overloadCracked}
                  <svg
                    viewBox="0 0 200 280"
                    class="pointer-events-none absolute inset-0 h-full w-full opacity-90"
                    aria-hidden="true"
                  >
                    <path
                      d="M100 140 L30 35 M100 140 L175 50 M100 140 L190 160 M100 140 L145 265 M100 140 L20 225 M100 140 L15 110"
                      stroke={currentRecord.card.rarity === "UR" ? "#22D3EE" : "#F59E0B"}
                      stroke-width="2.6"
                      fill="none"
                    />
                  </svg>
                {/if}

                <div class="relative z-10 flex items-center justify-between font-mono-num text-xs">
                  <span class="rounded-full bg-white/14 px-2.5 py-0.5 font-bold text-[#F5F2EB]">
                    {showPurpleMask
                      ? i18n.m.reveal.overloadMaskLabel
                      : slowRoll.isOverload
                        ? i18n.m.reveal.overloadSurgeLabel
                        : `${slowRoll.stage} / 3`}
                  </span>
                </div>

                <div class="relative z-10 my-auto flex flex-col items-center gap-2 text-center">
                  <p class="font-mono-num text-xs font-bold tracking-[0.2em] text-[#F06A00]">
                    {currentRecord.card.era} · {currentRecord.card.region}
                  </p>
                  {#if slowRoll.stage >= 2}
                    <p class="font-display text-[36px] font-extrabold leading-none text-[#FFFFFF]">
                      {currentRecord.card.teamCode}
                    </p>
                    <p class="text-sm font-semibold text-[#CBD5E1]">
                      {currentRecord.card.signatureHeroes
                        .slice(0, 2)
                        .map((h) => formatHeroName(h))
                        .join(" / ")}
                    </p>
                  {:else}
                    <p class="font-display text-[30px] font-extrabold text-[#FFFFFF]">
                      {formatSubRole(currentRecord.card.subRole)}
                    </p>
                  {/if}
                </div>

                <p class="relative z-10 text-center font-mono-num text-xs text-[#CBD5E1]">
                  {formatTeamName(currentRecord.card.teamCode, currentRecord.card.teamName)}
                </p>
              </button>
            </div>
          {:else}
            <!-- Unflipped Sealed Card: Always-Visible Breathing Rarity Glow + Corner Aura + 3D Tilt + Glossy Sheen -->
            {#key cardKey}
              <div
                role="presentation"
                class={`sealed-card-scene anim-sealed-arrive w-full ${
                  sealedTilting ? "is-tilting" : ""
                }`}
                style={`--px:${sealedPx};--py:${sealedPy};--nx:${sealedNx.toFixed(3)};--ny:${sealedNy.toFixed(3)};`}
                onpointermove={onSealedPointerMove}
                onpointerleave={() => {
                  resetSealedTilt();
                  clearCardBackHover();
                }}
                onpointercancel={() => {
                  resetSealedTilt();
                  clearCardBackHover();
                }}
              >
                <div
                  class={`sealed-card-shell sealed-rarity-${displayGlowRarity} w-full`}
                  data-card-rarity={displayGlowRarity}
                  data-rarity-glow="always-visible"
                  data-tilting={sealedTilting ? "true" : "false"}
                  style={sealedTilting
                    ? `transform:rotateY(${(sealedNx * 11).toFixed(2)}deg) rotateX(${(-sealedNy * 11).toFixed(2)}deg) scale3d(1.018, 1.018, 1.018);`
                    : undefined}
                >
                  <!-- Always-visible breathing outer rarity aura & glowing edge rim -->
                  <div class="sealed-outer-aura" aria-hidden="true"></div>
                  <div class="sealed-rim-border" aria-hidden="true"></div>

                  <button
                    type="button"
                    data-testid={TEST_IDS.sealedCardBtn}
                    onclick={() => {
                      clearCardBackHover();
                      resetSealedTilt();
                      appStore.flipFocusCard(currentFocusCardIndex, true);
                    }}
                    onpointerenter={() => startCardBackHover(cardKey, displayGlowRarity)}
                    onfocus={() => startCardBackHover(cardKey, displayGlowRarity)}
                    onblur={clearCardBackHover}
                    aria-label={`${[
                      i18n.m.reveal.sealedArchiveHeader,
                      i18n.m.meta.brandMark,
                      i18n.m.reveal.sealedSubBrand,
                      seqLabel,
                    ]
                      .filter(Boolean)
                      .join(" ")} — ${i18n.m.reveal.sealedCardAria(viewPos + 1)}`}
                    data-shimmer-active={shimmerActiveKey === cardKey ? "true" : "false"}
                    class="hit-target sealed-card-btn relative z-10 flex aspect-[2/3] w-full flex-col items-center justify-between overflow-hidden rounded-[18px] p-5 text-center"
                  >
                    {@render sealedCardBackInterior(
                      currentFocusCardIndex * 7 + 11,
                      `rb-${currentFocusCardIndex}`,
                      seqLabel,
                      true,
                    )}
                  </button>
                </div>
              </div>
            {/key}
          {/if}
        </div>

        <!-- Quiet Optional Sacralization Pills on CLIMAX_HOLD (only on NEW SR+ / folio seal) -->
        {#if isClimax && showSacralizationBar}
          {@const climaxCard = currentRecord.card}
          <div class="flex flex-col items-center gap-2 pt-0.5">
            <div class="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onclick={() => (imprintMenuOpen = !imprintMenuOpen)}
                aria-expanded={imprintMenuOpen}
                class="hit-target rounded-full border border-[#9A4D00]/35 bg-[#FFFBF5] px-3.5 py-1.5 text-xs font-bold text-[#9A4D00] shadow-2xs hover:bg-[#FEF3C7]"
              >
                {i18n.m.reveal.stampImprintBtn} {imprintMenuOpen ? "▴" : "▾"}
              </button>

              {#if appStore.unlocked.dreamRoster}
                <button
                  type="button"
                  onclick={() => appStore.quickSlotCardIntoRoster(climaxCard)}
                  class="hit-target rounded-full border border-[#181B20]/16 bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-bold text-[#181B20] shadow-2xs hover:border-[#B84400]"
                >
                  {i18n.m.reveal.quickSlotRosterBtn}
                </button>
              {/if}

              {#if appStore.completedFolioOnClimax}
                <button
                  type="button"
                  onclick={() => appStore.navigate("/binder")}
                  class="hit-target rounded-full bg-[#9F1239] px-3.5 py-1.5 text-xs font-bold text-[#FFF8F1]"
                >
                  {i18n.m.reveal.folioCompleteCta}
                </button>
              {/if}
            </div>

            {#if imprintMenuOpen}
              <div class="flex flex-wrap justify-center gap-1.5">
                {#each PERSONAL_IMPRINT_TAGS as tag (tag)}
                  <button
                    type="button"
                    onclick={() => applyImprint(climaxCard.id, tag)}
                    class={`hit-target rounded-full border px-3 py-1 font-mono-num text-[11px] font-bold transition ${
                      committed.cardImprints[climaxCard.id] === tag
                        ? "border-[#9A4D00] bg-[#9A4D00] text-[#FFFFFF]"
                        : "border-[#181B20]/18 bg-[#FFFFFF] text-[#181B20] hover:border-[#9A4D00]"
                    }`}
                  >
                    {formatImprintLabel(tag)}
                  </button>
                {/each}
              </div>
            {/if}
          </div>
        {/if}
      </div>

      <!-- RESPONSIVE ACTION RAIL: RIGHT side of card on Desktop/Landscape, BELOW card on Portrait Mobile -->
      <div class="reveal-action-rail" data-reveal-action-rail>
        {#if !isClimax}
          <button
            type="button"
            onclick={handleNextOrFlip}
            data-testid={TEST_IDS.revealNextBtn}
            data-reveal-next-btn
            class="hit-target reveal-primary-btn inline-flex items-center gap-3 rounded-full bg-[#181B20] py-2.5 pr-2.5 pl-6 text-sm font-bold text-[#F5F2EB] shadow-[0_12px_28px_rgba(24,27,32,0.26)] transition hover:bg-[#B84400]"
          >
            <span>
              {#if slowRoll}
                {i18n.m.reveal.revealNow}
              {:else if !isCurrentRevealed}
                {i18n.m.reveal.flipCard}
              {:else if hasNextUnflipped}
                {i18n.m.reveal.nextCard}
              {:else}
                {i18n.m.reveal.continueAction}
              {/if}
            </span>
            <span class="font-mono-num text-xs text-[#CBD5E1]">
              {viewPos + 1}/{totalFocus}
            </span>
            <span
              class="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F59E0B] text-sm font-extrabold text-[#111318]"
              aria-hidden="true"
            >
              →
            </span>
          </button>
        {:else}
          {#if remainingSamePack > 0}
            <button
              type="button"
              onclick={() => appStore.openAgainFromSummary()}
              data-testid={TEST_IDS.revealNextBtn}
              data-reveal-next-btn
              class="hit-target reveal-primary-btn inline-flex items-center gap-2.5 rounded-full bg-[#181B20] py-2.5 pr-2.5 pl-6 text-sm font-bold text-[#F5F2EB] shadow-[0_12px_28px_rgba(24,27,32,0.26)] transition hover:bg-[#B84400]"
            >
              <span>{i18n.m.reveal.nextPack}</span>
              <span class="font-mono-num text-xs text-[#CBD5E1]">×{remainingSamePack}</span>
              <span
                class="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F59E0B] text-sm font-extrabold text-[#111318]"
                aria-hidden="true"
              >
                →
              </span>
            </button>
          {/if}

          <button
            type="button"
            onclick={() => appStore.advanceFromClimaxToSummary()}
            data-testid={TEST_IDS.revealSummaryBtn}
            data-reveal-summary-btn
            class={`hit-target inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition ${
              remainingSamePack > 0
                ? "border border-[#181B20]/18 bg-[#FFFFFF] text-[#181B20] shadow-2xs hover:border-[#181B20]"
                : "bg-[#181B20] text-[#F5F2EB] shadow-[0_12px_28px_rgba(24,27,32,0.26)] hover:bg-[#B84400]"
            }`}
          >
            <span>{batch.cardsDrawn > 1 ? i18n.m.reveal.viewSummary : i18n.m.reveal.collectAndReturn}</span>
            {#if remainingSamePack === 0}
              <span aria-hidden="true">→</span>
            {/if}
          </button>

          {#if features.ultDraftEnabled && committed.ultCharge >= ULT_CHARGE_MAX}
            <button
              type="button"
              data-testid={TEST_IDS.packStartUltDraft}
              onclick={() => appStore.startUltDraft()}
              class="hit-target rounded-full bg-[#B84400] px-5 py-2.5 text-xs font-bold text-[#FFFFFF] shadow-sm hover:bg-[#993800]"
            >
              {i18n.m.reveal.launchUltDraft}
            </button>
          {/if}
        {/if}
      </div>
    </div>

    <!-- Bottom silent balance spacer on desktop so card stays optically centered -->
    <div class="reveal-bottom-spacer" aria-hidden="true"></div>
  </div>

<!-- =========================================================================
     SUMMARY: Clean Frameless Collector Grid (or Silent Matte Duplicate Ledger)
     ========================================================================= -->
{:else if fsm.state === "SUMMARY" && fsm.batch}
  {@const batch = fsm.batch}
  {@const remainingSamePack = committed.inventory[batch.packId] ?? 0}

  {#if batch.isAllDuplicateLowRarity}
    <!-- Anti-Soft-LDW Silent Matte Ledger -->
    <div class="anim-ledger-enter mx-auto my-6 flex w-full max-w-[540px] flex-col gap-3 rounded-2xl border border-[#181B20]/14 bg-[#EAE4D7] p-4 text-[#5C5449]">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#181B20]/10 pb-2.5">
        <p class="text-sm font-bold text-[#181B20]">
          {i18n.m.reveal.allDupLedgerTitle(batch.cardsDrawn, batch.totalDeltaDust)}
        </p>
        <div class="flex items-center gap-2">
          {#if remainingSamePack > 0}
            <button
              type="button"
              data-testid={TEST_IDS.summaryOpenAgain}
              onclick={() => appStore.openAgainFromSummary()}
              class="hit-target rounded-full bg-[#181B20] px-4 py-1.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
            >
              {i18n.m.reveal.openAgainCount(Math.min(batch.batchPacks, remainingSamePack))}
            </button>
          {/if}
          <button
            type="button"
            data-testid={TEST_IDS.summaryReturn}
            onclick={() => appStore.finishSummary()}
            class="hit-target rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-4 py-1.5 text-xs font-bold text-[#181B20]"
          >
            {i18n.m.common.back}
          </button>
        </div>
      </div>

      <div class="flex flex-col divide-y divide-[#181B20]/8">
        {#each batch.cards.slice(0, 6) as rec, idx (`${rec.cardId}_${idx}`)}
          <button
            type="button"
            onclick={() => appStore.openModal({ kind: "card", card: rec.card })}
            class="hit-target flex items-center justify-between gap-2 py-1.5 text-left text-xs hover:text-[#181B20]"
          >
            <span class="truncate font-bold text-[#181B20]">
              {rec.card.handle}
              <span class="ml-1.5 font-mono-num text-[11px] font-normal text-[#5C5449]">
                {rec.card.teamCode} · {rec.card.rarity}
              </span>
            </span>
            <span class="shrink-0 font-mono-num text-[11px] font-semibold">
              {i18n.m.reveal.dustGainBadge(rec.deltaDust)}
            </span>
          </button>
        {/each}
      </div>
    </div>
  {:else}
    <!-- Clean Frameless Card Overview Wall -->
    <div class="mx-auto flex w-full max-w-[920px] flex-col items-center gap-5 px-3 py-4 sm:px-5">
      <div class="flex flex-col items-center gap-1 text-center">
        <h2 class="text-lg font-extrabold text-[#181B20]">
          {i18n.m.reveal.summaryHeader(activePackName, batch.cardsDrawn)}
        </h2>
        <p class="flex flex-wrap items-center justify-center gap-2.5 font-mono-num text-xs text-[#474D57]">
          <span>{i18n.m.reveal.summaryNewLabel} <strong class="text-[#BE123C]">{batch.newCount}</strong></span>
          <span>+{batch.totalDeltaXp} {i18n.m.meta.xpUnit}</span>
          {#if batch.totalDeltaDust > 0}
            <span>+{batch.totalDeltaDust} {i18n.m.common.dust}</span>
          {/if}
          {#if batch.totalDeltaPrisms > 0}
            <span class="font-bold text-[#9A4D00]">+{batch.totalDeltaPrisms} {i18n.m.common.prisms}</span>
          {/if}
        </p>
      </div>

      <div
        class={`grid w-full gap-3 ${
          summaryCards.length <= 3
            ? "max-w-[660px] grid-cols-2 sm:grid-cols-3"
            : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
        }`}
      >
        {#each summaryCards as rec, i (`${rec.cardId}_${i}`)}
          <CardFace
            card={rec.card}
            compact={summaryCards.length > 6}
            isNew={rec.isNew}
            imprintTag={committed.cardImprints[rec.cardId] ?? null}
            badgeNote={
              rec.deltaPrisms > 0
                ? i18n.m.reveal.prismGainBadge(rec.deltaPrisms)
                : rec.deltaDust > 0
                  ? i18n.m.reveal.dustGainBadge(rec.deltaDust)
                  : undefined
            }
            onclick={() => appStore.openModal({ kind: "card", card: rec.card })}
          />
        {/each}
      </div>

      <div class="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {#if remainingSamePack > 0}
          <button
            type="button"
            data-testid={TEST_IDS.summaryOpenAgain}
            onclick={() => appStore.openAgainFromSummary()}
            class="hit-target rounded-full bg-[#181B20] px-6 py-2.5 text-xs font-bold text-[#F5F2EB] shadow-sm transition hover:bg-[#B84400]"
          >
            {i18n.m.reveal.openAgainWithRemaining(
              Math.min(batch.batchPacks, remainingSamePack),
              remainingSamePack,
            )}
          </button>
        {/if}

        {#if features.ultDraftEnabled && committed.ultCharge >= ULT_CHARGE_MAX}
          <button
            type="button"
            data-testid={TEST_IDS.packStartUltDraft}
            onclick={() => appStore.startUltDraft()}
            class="hit-target rounded-full bg-[#B84400] px-5 py-2.5 text-xs font-bold text-[#FFFFFF]"
          >
            {i18n.m.reveal.launchUltDraft}
          </button>
        {/if}

        <button
          type="button"
          data-testid={TEST_IDS.summaryReturn}
          onclick={() => appStore.finishSummary()}
          class="hit-target rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-6 py-2.5 text-xs font-bold text-[#181B20] hover:border-[#181B20]"
        >
          {i18n.m.reveal.returnToStage}
        </button>
      </div>
    </div>
  {/if}
{/if}

<!-- S8: Golden Closure Highlight Stage -->
{#if showGoldenClosure}
  {@const totalLeft = appStore.getTotalPackCount()}
  <div class="mx-auto flex w-full max-w-[760px] flex-col items-center gap-5 px-4 py-6 text-center">
    {#if goldenShowcaseCard}
      <CardShowcase
        card={goldenShowcaseCard}
        imprintTag={committed.cardImprints[goldenShowcaseCard.id] ?? null}
        onInspectFull={() => appStore.openModal({ kind: "card", card: goldenShowcaseCard })}
      />
    {/if}

    <div>
      <h2 class="text-lg font-extrabold text-[#181B20]">
        {i18n.m.reveal.goldenTitle(fsm.sessionPacksOpened)}
      </h2>
      <p class="mt-1 text-xs text-[#474D57]">
        {i18n.m.reveal.goldenFootprint(
          appStore.sessionDiversityCounts.eras,
          appStore.sessionDiversityCounts.regions,
        )}
      </p>
    </div>

    <div class="flex flex-wrap justify-center gap-2">
      <button
        type="button"
        onclick={() => (appStore.goldenShowcaseActive = false)}
        class="hit-target rounded-full bg-[#181B20] px-5 py-2.5 text-xs font-bold text-[#F5F2EB] hover:bg-[#B84400]"
      >
        {totalLeft > 0
          ? i18n.m.reveal.returnToStageWithCount(totalLeft)
          : i18n.m.reveal.returnToStage}
      </button>
      {#if features.scoutingBlitzEnabled}
        <button
          type="button"
          data-testid={TEST_IDS.packStartBlitz}
          onclick={() => appStore.startScoutingBlitz()}
          class="hit-target rounded-full bg-[#B84400] px-5 py-2.5 text-xs font-bold text-[#FFFFFF]"
        >
          {i18n.m.reveal.blitzEarnPacks}
        </button>
      {/if}
      {#if appStore.unlocked.supplyAndForge}
        <button
          type="button"
          onclick={() => appStore.navigate("/supply")}
          class="hit-target rounded-full border border-[#181B20]/20 bg-[#FFFFFF] px-5 py-2.5 text-xs font-bold text-[#181B20]"
        >
          {i18n.m.reveal.goToSupply}
        </button>
      {/if}
    </div>
  </div>
{/if}

<style>
  /* =========================================================================
   * 1. PACK-LEVEL MAX-RARITY ORGANIC FEATHERED AMBIENT EDGE WASH
   *    Zero rigid 1-2px screen rectangle border — pure cosine-feathered light!
   * ========================================================================= */
  .pack-max-aura-frame {
    pointer-events: none;
    position: fixed;
    inset: 0;
    z-index: 2;
    overflow: hidden;
  }

  .pack-aura-curtains {
    position: absolute;
    inset: 0;
    animation: pack-aura-breathe 3.2s ease-in-out infinite;
  }

  .pack-max-aura-frame.aura-phase-tear .pack-aura-curtains {
    opacity: 0.95;
  }

  /* N: Cool tungsten-silver organic perimeter wash */
  .aura-tier-N .pack-aura-curtains {
    background:
      linear-gradient(180deg, rgba(148, 163, 184, 0.22) 0%, rgba(148, 163, 184, 0.09) 7%, rgba(148, 163, 184, 0.02) 16%, transparent 26%),
      linear-gradient(0deg, rgba(148, 163, 184, 0.20) 0%, rgba(148, 163, 184, 0.08) 7%, rgba(148, 163, 184, 0.02) 15%, transparent 24%),
      linear-gradient(90deg, rgba(148, 163, 184, 0.19) 0%, rgba(148, 163, 184, 0.07) 6%, rgba(148, 163, 184, 0.015) 14%, transparent 22%),
      linear-gradient(270deg, rgba(148, 163, 184, 0.19) 0%, rgba(148, 163, 184, 0.07) 6%, rgba(148, 163, 184, 0.015) 14%, transparent 22%);
  }

  /* R: Electric cyan organic bounce light */
  .aura-tier-R .pack-aura-curtains {
    background:
      linear-gradient(180deg, rgba(56, 189, 248, 0.26) 0%, rgba(56, 189, 248, 0.11) 8%, rgba(56, 189, 248, 0.025) 18%, transparent 28%),
      linear-gradient(0deg, rgba(56, 189, 248, 0.22) 0%, rgba(56, 189, 248, 0.09) 7%, rgba(56, 189, 248, 0.02) 16%, transparent 25%),
      linear-gradient(90deg, rgba(56, 189, 248, 0.24) 0%, rgba(56, 189, 248, 0.09) 7%, rgba(56, 189, 248, 0.02) 16%, transparent 24%),
      linear-gradient(270deg, rgba(56, 189, 248, 0.24) 0%, rgba(56, 189, 248, 0.09) 7%, rgba(56, 189, 248, 0.02) 16%, transparent 24%),
      radial-gradient(ellipse 42% 38% at 0% 0%, rgba(125, 211, 252, 0.18) 0%, transparent 72%),
      radial-gradient(ellipse 42% 38% at 100% 100%, rgba(14, 165, 233, 0.16) 0%, transparent 72%);
  }

  /* SR: Luminous amethyst organic bounce light */
  .aura-tier-SR .pack-aura-curtains {
    background:
      linear-gradient(180deg, rgba(168, 85, 247, 0.28) 0%, rgba(168, 85, 247, 0.12) 8%, rgba(168, 85, 247, 0.03) 18%, transparent 28%),
      linear-gradient(0deg, rgba(168, 85, 247, 0.24) 0%, rgba(168, 85, 247, 0.10) 7%, rgba(168, 85, 247, 0.025) 16%, transparent 26%),
      linear-gradient(90deg, rgba(168, 85, 247, 0.26) 0%, rgba(168, 85, 247, 0.10) 7%, rgba(168, 85, 247, 0.02) 16%, transparent 25%),
      linear-gradient(270deg, rgba(168, 85, 247, 0.26) 0%, rgba(168, 85, 247, 0.10) 7%, rgba(168, 85, 247, 0.02) 16%, transparent 25%),
      radial-gradient(ellipse 44% 40% at 0% 0%, rgba(192, 132, 252, 0.20) 0%, transparent 72%),
      radial-gradient(ellipse 44% 40% at 100% 100%, rgba(147, 51, 234, 0.18) 0%, transparent 72%);
  }

  /* SSR: Radiant molten gold + warm ember bounce light */
  .aura-tier-SSR .pack-aura-curtains {
    background:
      linear-gradient(180deg, rgba(245, 158, 11, 0.32) 0%, rgba(245, 158, 11, 0.14) 9%, rgba(234, 88, 12, 0.035) 19%, transparent 30%),
      linear-gradient(0deg, rgba(234, 88, 12, 0.26) 0%, rgba(245, 158, 11, 0.11) 8%, rgba(245, 158, 11, 0.025) 17%, transparent 27%),
      linear-gradient(90deg, rgba(245, 158, 11, 0.28) 0%, rgba(245, 158, 11, 0.11) 8%, rgba(245, 158, 11, 0.025) 17%, transparent 26%),
      linear-gradient(270deg, rgba(245, 158, 11, 0.28) 0%, rgba(245, 158, 11, 0.11) 8%, rgba(245, 158, 11, 0.025) 17%, transparent 26%),
      radial-gradient(ellipse 46% 42% at 0% 0%, rgba(253, 224, 71, 0.22) 0%, transparent 72%),
      radial-gradient(ellipse 46% 42% at 100% 100%, rgba(249, 115, 22, 0.20) 0%, transparent 72%);
  }

  /* UR: Iridescent prism cyan-gold-magenta bounce light */
  .aura-tier-UR .pack-aura-curtains {
    background:
      linear-gradient(180deg, rgba(34, 211, 238, 0.28) 0%, rgba(253, 224, 71, 0.11) 9%, rgba(232, 121, 249, 0.03) 19%, transparent 30%),
      linear-gradient(0deg, rgba(253, 224, 71, 0.26) 0%, rgba(232, 121, 249, 0.10) 8%, rgba(34, 211, 238, 0.025) 17%, transparent 27%),
      linear-gradient(90deg, rgba(34, 211, 238, 0.28) 0%, rgba(34, 211, 238, 0.10) 8%, rgba(34, 211, 238, 0.02) 17%, transparent 26%),
      linear-gradient(270deg, rgba(232, 121, 249, 0.28) 0%, rgba(232, 121, 249, 0.10) 8%, rgba(232, 121, 249, 0.02) 17%, transparent 26%),
      radial-gradient(ellipse 48% 42% at 0% 0%, rgba(34, 211, 238, 0.22) 0%, transparent 72%),
      radial-gradient(ellipse 48% 42% at 100% 0%, rgba(232, 121, 249, 0.22) 0%, transparent 72%),
      radial-gradient(ellipse 52% 40% at 50% 100%, rgba(253, 224, 71, 0.20) 0%, transparent 72%);
  }

  @keyframes pack-aura-breathe {
    0%, 100% { opacity: 0.76; }
    50% { opacity: 1; }
  }

  /* =========================================================================
   * 2. PROGRESSIVE FOIL TEAR + ARKNIGHTS-INSPIRED VOLUMETRIC SLIT LIGHT
   * ========================================================================= */
  .tear-cinema-vignette {
    pointer-events: none;
    position: fixed;
    inset: 0;
    z-index: 4;
    background: radial-gradient(
      ellipse 72% 72% at 50% 48%,
      rgba(10, 13, 20, 0.34) 0%,
      rgba(10, 13, 20, 0.50) 56%,
      rgba(7, 9, 14, 0.68) 100%
    );
    will-change: opacity;
  }

  .tear-pack-rig {
    position: relative;
    display: flex;
    flex-direction: column;
  }

  /* Inner dark brushed metallic foil wall inside the opened pouch */
  .tear-inner-sleeve {
    pointer-events: none;
    position: absolute;
    left: 2%;
    right: 2%;
    top: 11.5%;
    bottom: 3%;
    z-index: 8;
    border-radius: 4px;
    background: linear-gradient(180deg, #323948 0%, #171B24 38%, #0B0E14 100%);
    overflow: hidden;
  }

  .tear-inner-glow {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 62%;
  }
  .tear-sleeve-N .tear-inner-glow { background: linear-gradient(180deg, rgba(226, 232, 240, 0.72) 0%, rgba(148, 163, 184, 0.22) 48%, transparent 100%); }
  .tear-sleeve-R .tear-inner-glow { background: linear-gradient(180deg, rgba(224, 242, 254, 0.85) 0%, rgba(56, 189, 248, 0.36) 48%, transparent 100%); }
  .tear-sleeve-SR .tear-inner-glow { background: linear-gradient(180deg, rgba(243, 232, 255, 0.88) 0%, rgba(168, 85, 247, 0.42) 48%, transparent 100%); }
  .tear-sleeve-SSR .tear-inner-glow { background: linear-gradient(180deg, rgba(255, 251, 235, 0.94) 0%, rgba(251, 191, 36, 0.50) 45%, rgba(234, 88, 12, 0.18) 76%, transparent 100%); }
  .tear-sleeve-UR .tear-inner-glow { background: linear-gradient(180deg, rgba(255, 255, 255, 0.94) 0%, rgba(34, 211, 238, 0.48) 42%, rgba(232, 121, 249, 0.26) 74%, transparent 100%); }

  /* Card emergence window: sits between back god-rays (z:10) and front pouch (z:18) */
  .tear-card-emergence-slot {
    pointer-events: none;
    position: absolute;
    left: 4%;
    right: 4%;
    top: -42%;
    bottom: 12%;
    z-index: 14;
    overflow: hidden;
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }

  .tear-rising-card {
    position: relative;
    width: 100%;
    aspect-ratio: 2 / 3;
    border-radius: 18px;
    will-change: transform, opacity;
  }

  .tear-rising-rim {
    position: absolute;
    inset: -2px;
    border-radius: 20px;
    background: var(--sealed-rim-bg, linear-gradient(145deg, #CBD5E1, #64748B));
  }

  .tear-rising-body {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: 18px;
    overflow: hidden;
    background: linear-gradient(156deg, #252B37 0%, #151922 52%, #0B0E14 100%);
    color: #F5F2EB;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
  }

  /* Synchronized 2-layer progressive top tear strip */
  .tear-top-slot {
    position: relative;
    z-index: 30;
    width: 100%;
    flex-shrink: 0;
  }

  .tear-top-unripped {
    position: relative;
    width: 100%;
    will-change: clip-path, opacity;
  }

  .tear-top-peeling {
    position: absolute;
    inset: 0;
    width: 100%;
    will-change: transform, clip-path, opacity;
  }

  .tear-flap-edge-glint {
    pointer-events: none;
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 2px;
    z-index: 20;
  }

  /* Backlighting volumetric god-rays layer strictly anchored at dotted seam (z:10) */
  .tear-rays-seam {
    pointer-events: none;
    position: relative;
    z-index: 10;
    width: 100%;
    height: 0;
    overflow: visible;
  }

  /* Volumetric optical SVG + rising incandescent embers strictly anchored at dotted seam */
  .tear-fissure-seam {
    pointer-events: none;
    position: relative;
    z-index: 24;
    width: 100%;
    height: 0;
    overflow: visible;
  }

  .tear-volumetric-svg {
    position: absolute;
    left: -100%;
    width: 300%;
    top: 0;
    height: auto;
    aspect-ratio: 800 / 560;
    transform: translateY(-71.4286%);
    pointer-events: none;
    overflow: visible;
  }

  .tear-ember {
    pointer-events: none;
    position: absolute;
    top: -2px;
    width: var(--emb-s, 3px);
    height: var(--emb-s, 3px);
    border-radius: 999px;
    background: #FFFFFF;
    box-shadow: 0 0 8px 2px var(--ember-halo, #CBD5E1);
    will-change: transform, opacity;
  }

  /* Lower foil pouch front (z:18 occludes rising card until it clears the glowing lip) */
  .tear-body-wrapper {
    position: relative;
    z-index: 18;
    display: flex;
    flex: 1;
    min-height: 0;
    width: 100%;
    will-change: transform, opacity;
  }

  .tear-pouch-lip-light {
    pointer-events: none;
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 2.5px;
    z-index: 22;
  }

  /* =========================================================================
   * 3. RESPONSIVE REVEAL STAGE LAYOUT (Desktop RIGHT rail / Mobile BELOW)
   * ========================================================================= */
  .progress-pip {
    transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease;
  }

  /* Default: Portrait Mobile (< 768px portrait) — proportional card + CTA BELOW */
  .reveal-main-arena {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.95rem;
    width: 100%;
    max-width: 1040px;
    margin: auto 0;
    padding: 0.5rem 0;
  }

  .reveal-card-column {
    --cs-max-w: min(296px, 76vw, calc((100dvh - 228px) * 0.6667));
    width: 100%;
    max-width: var(--cs-max-w);
  }

  .reveal-card-slot {
    width: 100%;
  }

  .reveal-action-rail {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 0.625rem;
    width: 100%;
  }

  .reveal-bottom-spacer {
    display: none;
  }

  /* Desktop / Landscape (>= 768px OR landscape >= 560px) — Card dead-center, CTA on RIGHT */
  @media (min-width: 768px), (orientation: landscape) and (min-width: 560px) {
    .reveal-main-arena {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      align-items: center;
      justify-items: center;
      column-gap: clamp(1.5rem, 3.6vw, 3.5rem);
      padding: 0.75rem 0;
    }

    .reveal-card-column {
      grid-column: 2;
      --cs-max-w: min(310px, calc((100dvh - 168px) * 0.6667));
      width: var(--cs-max-w);
      max-width: var(--cs-max-w);
    }

    .reveal-action-rail {
      grid-column: 3;
      justify-self: start;
      align-self: center;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: 0.75rem;
      width: auto;
    }

    .reveal-bottom-spacer {
      display: block;
      height: 1.5rem;
    }
  }

  @media (max-height: 500px) and (min-width: 560px) {
    .reveal-card-column {
      --cs-max-w: min(230px, calc((100dvh - 116px) * 0.6667));
    }
    .reveal-bottom-spacer {
      height: 0.25rem;
    }
  }

  /* =========================================================================
   * 4. UNFLIPPED SEALED CARD: ALWAYS-VISIBLE RARITY GLOW + 3D TILT + SHEEN
   * ========================================================================= */
  .sealed-card-scene {
    perspective: 1000px;
  }

  .sealed-card-shell {
    position: relative;
    border-radius: 20px;
    transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .sealed-card-scene.is-tilting .sealed-card-shell {
    transition: transform 90ms cubic-bezier(0.2, 0.8, 0.2, 1);
    will-change: transform;
  }

  /* Rarity color tokens for unflipped card glow (cosine-feathered to 0% well before edge) */
  .sealed-rarity-N {
    --sealed-accent: #94A3B8;
    --sealed-accent-hi: #E2E8F0;
    --sealed-rim-bg: linear-gradient(145deg, #CBD5E1 0%, #94A3B8 50%, #64748B 100%);
    --sealed-aura-bg: radial-gradient(ellipse 48% 50% at 50% 50%, rgba(148, 163, 184, 0.56) 0%, rgba(148, 163, 184, 0.26) 44%, rgba(148, 163, 184, 0.06) 68%, transparent 88%);
    --sealed-inner-wash: radial-gradient(circle at 0% 0%, rgba(203, 213, 225, 0.22) 0%, transparent 45%), radial-gradient(circle at 100% 100%, rgba(148, 163, 184, 0.22) 0%, transparent 45%);
    --sealed-glow-shadow: 0 22px 52px rgba(15, 23, 42, 0.26), 0 0 26px rgba(148, 163, 184, 0.44);
  }

  .sealed-rarity-R {
    --sealed-accent: #38BDF8;
    --sealed-accent-hi: #BAE6FD;
    --sealed-rim-bg: linear-gradient(145deg, #BAE6FD 0%, #38BDF8 48%, #0284C7 100%);
    --sealed-aura-bg: radial-gradient(ellipse 48% 50% at 50% 50%, rgba(56, 189, 248, 0.72) 0%, rgba(56, 189, 248, 0.32) 44%, rgba(2, 132, 199, 0.08) 68%, transparent 88%);
    --sealed-inner-wash: radial-gradient(circle at 0% 0%, rgba(56, 189, 248, 0.34) 0%, transparent 48%), radial-gradient(circle at 100% 100%, rgba(14, 165, 233, 0.32) 0%, transparent 48%);
    --sealed-glow-shadow: 0 22px 54px rgba(12, 74, 110, 0.32), 0 0 36px rgba(56, 189, 248, 0.62);
  }

  .sealed-rarity-SR {
    --sealed-accent: #A855F7;
    --sealed-accent-hi: #E9D5FF;
    --sealed-rim-bg: linear-gradient(142deg, #F3E8FF 0%, #C084FC 38%, #A855F7 68%, #7E22CE 100%);
    --sealed-aura-bg: radial-gradient(ellipse 49% 51% at 50% 50%, rgba(168, 85, 247, 0.80) 0%, rgba(168, 85, 247, 0.36) 44%, rgba(126, 34, 206, 0.09) 68%, transparent 88%);
    --sealed-inner-wash: radial-gradient(circle at 0% 0%, rgba(192, 132, 252, 0.38) 0%, transparent 50%), radial-gradient(circle at 100% 100%, rgba(168, 85, 247, 0.38) 0%, transparent 50%);
    --sealed-glow-shadow: 0 24px 58px rgba(59, 7, 100, 0.36), 0 0 44px rgba(168, 85, 247, 0.72);
  }

  .sealed-rarity-SSR {
    --sealed-accent: #F59E0B;
    --sealed-accent-hi: #FEF08A;
    --sealed-rim-bg: linear-gradient(138deg, #FFFBEB 0%, #FDE047 28%, #F59E0B 62%, #B45309 100%);
    --sealed-aura-bg: radial-gradient(ellipse 50% 52% at 50% 50%, rgba(251, 191, 36, 0.88) 0%, rgba(245, 158, 11, 0.42) 44%, rgba(234, 88, 12, 0.11) 68%, transparent 88%);
    --sealed-inner-wash: radial-gradient(circle at 0% 0%, rgba(253, 224, 71, 0.42) 0%, transparent 52%), radial-gradient(circle at 100% 100%, rgba(245, 158, 11, 0.44) 0%, transparent 52%);
    --sealed-glow-shadow: 0 26px 62px rgba(120, 53, 15, 0.40), 0 0 54px rgba(245, 158, 11, 0.82);
  }

  .sealed-rarity-UR {
    --sealed-accent: #22D3EE;
    --sealed-accent-hi: #FFFFFF;
    --sealed-rim-bg: linear-gradient(132deg, #22D3EE 0%, #FDE047 34%, #E879F9 68%, #22D3EE 100%);
    --sealed-aura-bg:
      radial-gradient(ellipse 44% 42% at 32% 30%, rgba(34, 211, 238, 0.72) 0%, rgba(34, 211, 238, 0.18) 46%, transparent 78%),
      radial-gradient(ellipse 44% 42% at 68% 70%, rgba(232, 121, 249, 0.72) 0%, rgba(232, 121, 249, 0.18) 46%, transparent 78%),
      radial-gradient(ellipse 48% 48% at 50% 50%, rgba(253, 224, 71, 0.54) 0%, rgba(253, 224, 71, 0.14) 48%, transparent 82%);
    --sealed-inner-wash:
      radial-gradient(circle at 0% 0%, rgba(34, 211, 238, 0.44) 0%, transparent 52%),
      radial-gradient(circle at 100% 0%, rgba(253, 224, 71, 0.34) 0%, transparent 48%),
      radial-gradient(circle at 100% 100%, rgba(232, 121, 249, 0.44) 0%, transparent 52%);
    --sealed-glow-shadow: 0 26px 64px rgba(15, 23, 42, 0.46), 0 0 56px rgba(34, 211, 238, 0.76), 0 0 72px rgba(232, 121, 249, 0.48);
  }

  /* Wide unclipped feathered outer rarity halo (zero boxy border clip, animates opacity + scale ONLY) */
  .sealed-outer-aura {
    pointer-events: none;
    position: absolute;
    inset: -72px;
    z-index: 0;
    border-radius: 0;
    background: var(--sealed-aura-bg);
    animation: sealed-aura-breathe 2.4s ease-in-out infinite;
  }

  .sealed-rarity-SSR .sealed-outer-aura,
  .sealed-rarity-UR .sealed-outer-aura {
    inset: -84px;
    animation-duration: 1.85s;
  }

  @keyframes sealed-aura-breathe {
    0%, 100% {
      opacity: 0.72;
      transform: scale(0.975);
    }
    50% {
      opacity: 1;
      transform: scale(1.035);
    }
  }

  /* Crisp luminous outer rim border framing the card */
  .sealed-rim-border {
    pointer-events: none;
    position: absolute;
    inset: -3px;
    z-index: 2;
    border-radius: 21px;
    background: var(--sealed-rim-bg);
    box-shadow: var(--sealed-glow-shadow);
  }

  .sealed-card-btn,
  .slowroll-card-btn {
    background: linear-gradient(156deg, #252B37 0%, #151922 52%, #0B0E14 100%);
    color: #F5F2EB;
    cursor: pointer;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
  }

  .sealed-inner-aura {
    pointer-events: none;
    position: absolute;
    inset: 0;
    z-index: 1;
    background: var(--sealed-inner-wash);
  }

  /* 4-corner breathing rarity energy brackets */
  .sealed-corner {
    pointer-events: none;
    position: absolute;
    z-index: 6;
    width: 22px;
    height: 22px;
    border-color: var(--sealed-accent-hi);
    animation: sealed-corner-pulse 2.2s ease-in-out infinite;
  }
  .sealed-corner-tl { top: 10px; left: 10px; border-top: 2.5px solid var(--sealed-accent-hi); border-left: 2.5px solid var(--sealed-accent-hi); border-top-left-radius: 6px; }
  .sealed-corner-tr { top: 10px; right: 10px; border-top: 2.5px solid var(--sealed-accent-hi); border-right: 2.5px solid var(--sealed-accent-hi); border-top-right-radius: 6px; }
  .sealed-corner-bl { bottom: 10px; left: 10px; border-bottom: 2.5px solid var(--sealed-accent-hi); border-left: 2.5px solid var(--sealed-accent-hi); border-bottom-left-radius: 6px; }
  .sealed-corner-br { bottom: 10px; right: 10px; border-bottom: 2.5px solid var(--sealed-accent-hi); border-right: 2.5px solid var(--sealed-accent-hi); border-bottom-right-radius: 6px; }

  @keyframes sealed-corner-pulse {
    0%, 100% { opacity: 0.65; }
    50% { opacity: 1; }
  }

  /* Swiss architectural center stamp */
  .sealed-stamp-box {
    position: relative;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(11, 14, 20, 0.56);
    border-radius: 10px;
  }

  .sealed-lug {
    pointer-events: none;
    position: absolute;
    width: 9px;
    height: 9px;
  }
  .sealed-lug-tl { top: -1px; left: -1px; border-top: 2px solid var(--sealed-accent); border-left: 2px solid var(--sealed-accent); }
  .sealed-lug-tr { top: -1px; right: -1px; border-top: 2px solid var(--sealed-accent); border-right: 2px solid var(--sealed-accent); }
  .sealed-lug-bl { bottom: -1px; left: -1px; border-bottom: 2px solid var(--sealed-accent); border-left: 2px solid var(--sealed-accent); }
  .sealed-lug-br { bottom: -1px; right: -1px; border-bottom: 2px solid var(--sealed-accent); border-right: 2px solid var(--sealed-accent); }

  .sealed-accent-bar {
    background: var(--sealed-rim-bg);
  }

  /* 2.2x specular-slip glossy foil sheen on unflipped card (zero mix-blend) */
  .sealed-gloss-layer {
    pointer-events: none;
    position: absolute;
    inset: 0;
    z-index: 8;
    overflow: hidden;
    border-radius: inherit;
    opacity: 0.35;
    transition: opacity 240ms ease;
  }

  .sealed-card-scene:hover .sealed-gloss-layer,
  .sealed-card-scene.is-tilting .sealed-gloss-layer {
    opacity: 1;
  }

  .sealed-gloss-spot {
    position: absolute;
    inset: 0;
    background: radial-gradient(
      circle 185px at var(--px, 50%) var(--py, 35%),
      rgba(255, 255, 255, 0.28) 0%,
      rgba(255, 255, 255, 0.09) 36%,
      transparent 70%
    );
  }

  .sealed-gloss-ribbon {
    position: absolute;
    inset: -48%;
    background: linear-gradient(
      118deg,
      transparent 30%,
      rgba(255, 255, 255, 0.22) 46%,
      rgba(255, 255, 255, 0.06) 54%,
      transparent 68%
    );
    transform: translate3d(
      calc(var(--nx, 0) * -22%),
      calc(var(--ny, 0) * -18%),
      0
    );
    transition: transform 110ms linear;
  }

  /* Next sealed card arrival transition */
  .anim-sealed-arrive {
    animation: sealed-card-arrive 280ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  @keyframes sealed-card-arrive {
    from {
      opacity: 0;
      transform: translate3d(28px, 6px, 0) scale(0.95);
    }
    to {
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
    }
  }

  /* =========================================================================
   * 5. CRISP 3D Y-AXIS CARD FLIP ANIMATION + RARITY FLASH BURST
   * ========================================================================= */
  .flip-ghost-back {
    pointer-events: none;
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    aspect-ratio: 2 / 3;
    z-index: 25;
    border-radius: 18px;
    animation: card-flip-out 185ms cubic-bezier(0.4, 0, 0.85, 0.5) forwards;
  }

  .sealed-card-face-inner {
    position: relative;
    z-index: 4;
    width: 100%;
    height: 100%;
    border-radius: 18px;
    overflow: hidden;
    background: linear-gradient(156deg, #252B37 0%, #151922 52%, #0B0E14 100%);
    color: #F5F2EB;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
  }

  @keyframes card-flip-out {
    0% {
      opacity: 1;
      transform: perspective(1050px) rotateY(0deg) scale(1);
    }
    92% {
      opacity: 1;
      transform: perspective(1050px) rotateY(88deg) scale(1.045);
    }
    100% {
      opacity: 0;
      transform: perspective(1050px) rotateY(90deg) scale(1.05);
    }
  }

  .anim-card-flip-in {
    animation: card-flip-in 460ms cubic-bezier(0.18, 0.9, 0.28, 1) both;
  }

  @keyframes card-flip-in {
    0%, 36% {
      opacity: 0;
      transform: perspective(1050px) rotateY(-90deg) scale(0.96);
    }
    39% {
      opacity: 1;
      transform: perspective(1050px) rotateY(-86deg) scale(1.055);
    }
    76% {
      opacity: 1;
      transform: perspective(1050px) rotateY(5deg) scale(1.015);
    }
    100% {
      opacity: 1;
      transform: none;
    }
  }

  /* Single smooth rarity flash burst blooming at the 90deg flip crossing (wide unclipped radial) */
  .flip-rarity-burst {
    pointer-events: none;
    position: absolute;
    inset: -96px;
    z-index: 4;
    border-radius: 0;
    animation: flip-burst-pop 460ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .flip-burst-N { background: radial-gradient(ellipse 46% 48% at 50% 50%, rgba(226, 232, 240, 0.62) 0%, rgba(148, 163, 184, 0.22) 38%, transparent 78%); }
  .flip-burst-R { background: radial-gradient(ellipse 46% 48% at 50% 50%, rgba(224, 242, 254, 0.78) 0%, rgba(56, 189, 248, 0.30) 40%, transparent 78%); }
  .flip-burst-SR { background: radial-gradient(ellipse 46% 48% at 50% 50%, rgba(243, 232, 255, 0.84) 0%, rgba(168, 85, 247, 0.34) 40%, transparent 78%); }
  .flip-burst-SSR { background: radial-gradient(ellipse 48% 50% at 50% 50%, rgba(255, 251, 235, 0.92) 0%, rgba(245, 158, 11, 0.44) 40%, rgba(234, 88, 12, 0.14) 62%, transparent 80%); }
  .flip-burst-UR { background: radial-gradient(ellipse 48% 50% at 50% 50%, rgba(255, 255, 255, 0.94) 0%, rgba(34, 211, 238, 0.50) 30%, rgba(232, 121, 249, 0.36) 52%, transparent 80%); }

  @keyframes flip-burst-pop {
    0%, 28% {
      opacity: 0;
      transform: scale(0.45);
    }
    46% {
      opacity: 1;
      transform: scale(1.22);
    }
    100% {
      opacity: 0;
      transform: scale(1.52);
    }
  }

  /* =========================================================================
   * 6. VESTIBULAR-SAFE REDUCED MOTION (Clean opacity/light crossfade)
   * ========================================================================= */
  @media (prefers-reduced-motion: reduce) {
    .pack-aura-curtains,
    .sealed-outer-aura,
    .sealed-corner,
    .flip-ghost-back,
    .flip-rarity-burst,
    .anim-sealed-arrive,
    .anim-card-flip-in {
      animation: none !important;
    }

    .tear-pack-rig,
    .sealed-card-shell,
    .sealed-gloss-ribbon {
      transform: none !important;
      transition: none !important;
    }

    .tear-stage,
    .anim-sealed-arrive,
    .anim-card-flip-in {
      animation: rm-reveal-fade 180ms ease-out both !important;
    }
  }

  :global([data-reduced-motion="true"]) .pack-aura-curtains,
  :global([data-reduced-motion="true"]) .sealed-outer-aura,
  :global([data-reduced-motion="true"]) .sealed-corner,
  :global([data-reduced-motion="true"]) .flip-ghost-back,
  :global([data-reduced-motion="true"]) .flip-rarity-burst {
    animation: none !important;
  }

  :global([data-reduced-motion="true"]) .tear-pack-rig,
  :global([data-reduced-motion="true"]) .sealed-card-shell,
  :global([data-reduced-motion="true"]) .sealed-gloss-ribbon {
    transform: none !important;
    transition: none !important;
  }

  :global([data-reduced-motion="true"]) .anim-sealed-arrive,
  :global([data-reduced-motion="true"]) .anim-card-flip-in {
    animation: rm-reveal-fade 180ms ease-out both !important;
  }

  @keyframes rm-reveal-fade {
    from { opacity: 0; }
    to { opacity: 1; }
  }
</style>
