import type {
  CommittedState,
  ExperimentArms,
  ExperimentLayerConfig,
  ExperimentLayerId,
  MicroLoopType,
  PityDisplayMode,
  Rarity,
  TearMethod,
} from "./types.js";

/** Frozen three-direction baseline experiment version (Dir1/Dir2/Dir3 LOCKED v1.0). */
export const PHASE1_EXPERIMENT_VERSION = "2.0" as const;

/**
 * Phase 1 orthogonal 2-layer experimental configuration (ARCHITECTURE_PLAN §3.1):
 * - layer_sensory: held constant at B_sweetspot in Phase 1 (eliminates Exp 1 x Exp 3 interaction)
 * - layer_framing (Exp 2: exp_pity_framing): 3-arm 1:1:1 (A_opaque / B_count_up / C_countdown)
 * - layer_loop (Exp 3: exp_zero_deadtime_loop): 2-arm 1:1 (A_timer_gate / C_full_zero_deadtime)
 */
export const PHASE1_EXPERIMENT_LAYERS: readonly ExperimentLayerConfig[] = [
  {
    layerId: "layer_sensory",
    experimentId: "exp_sensory_baseline_p1",
    salt: "ow_p1_sensory_v1",
    arms: [{ id: "B_sweetspot", weight: 10000 }],
  },
  {
    layerId: "layer_framing",
    experimentId: "exp_pity_framing",
    salt: "ow_p1_exp2_framing_v1",
    arms: [
      { id: "A_opaque", weight: 3333 },
      { id: "B_count_up", weight: 3333 },
      { id: "C_countdown", weight: 3334 },
    ],
  },
  {
    layerId: "layer_loop",
    experimentId: "exp_zero_deadtime_loop",
    salt: "ow_p1_exp3_loop_v1",
    arms: [
      { id: "A_timer_gate", weight: 5000 },
      { id: "C_full_zero_deadtime", weight: 5000 },
    ],
  },
];

/**
 * Standard 32-bit FNV-1a unsigned hash for zero-latency deterministic bucketing.
 */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministically assign arms across orthogonal experiment layers using FNV-1a(sid:layerId:salt) % 10000.
 */
export function assignExperimentArms(
  sessionId: string,
  layers: readonly ExperimentLayerConfig[] = PHASE1_EXPERIMENT_LAYERS,
): ExperimentArms {
  const assigned: Record<string, string> = {
    layer_sensory: "B_sweetspot",
    layer_framing: "B_count_up",
    layer_loop: "C_full_zero_deadtime",
  };

  for (const layer of layers) {
    const totalWeight = layer.arms.reduce((acc, a) => acc + a.weight, 0);
    if (totalWeight <= 0) {
      throw new Error(`Experiment layer "${layer.layerId}" has non-positive total weight`);
    }
    const bucket = fnv1a32(`${sessionId}:${layer.layerId}:${layer.salt}`) % totalWeight;
    let cursor = 0;
    for (const arm of layer.arms) {
      cursor += arm.weight;
      if (bucket < cursor) {
        assigned[layer.layerId] = arm.id;
        break;
      }
    }
  }

  return assigned as ExperimentArms;
}

export interface ResolvedExperimentFeatures {
  pityDisplayMode: PityDisplayMode;
  ultDraftEnabled: boolean;
  scoutingBlitzEnabled: boolean;
  sensoryCadence: string;
}

/** Translate assigned experiment arms into concrete UI/gameplay feature flags (never alters real odds). */
export function resolveExperimentFeatures(
  arms: Readonly<ExperimentArms>,
): ResolvedExperimentFeatures {
  let pityDisplayMode: PityDisplayMode = "count_up";
  if (arms.layer_framing === "A_opaque") {
    pityDisplayMode = "opaque";
  } else if (
    arms.layer_framing === "C_countdown" ||
    arms.layer_framing === "C_countdown_remaining"
  ) {
    pityDisplayMode = "countdown";
  } else if (arms.layer_framing === "D_dynamic_small_area") {
    pityDisplayMode = "dynamic_small_area";
  }

  const fullLoop = arms.layer_loop !== "A_timer_gate";

  return {
    pityDisplayMode,
    ultDraftEnabled: fullLoop,
    scoutingBlitzEnabled: fullLoop,
    sensoryCadence: arms.layer_sensory,
  };
}

// ============================================================================
// Debrief Card Unlock Window & Permanent lab_override Lock
// ============================================================================

export const DEBRIEF_MIN_PACKS = 22;
export const DEBRIEF_POST_SSR_RESET_BUFFER = 4;

/**
 * Exact debrief unlock threshold (ARCHITECTURE_PLAN §3.2 / B-07):
 * max(22, firstSsrResetPack + 4) — protects the Exp 2 soft/hard pity & post-pity churn window.
 */
export function getDebriefUnlockPack(firstSsrResetPack: number | null): number {
  if (firstSsrResetPack === null) {
    return DEBRIEF_MIN_PACKS;
  }
  return Math.max(
    DEBRIEF_MIN_PACKS,
    Math.floor(firstSsrResetPack) + DEBRIEF_POST_SSR_RESET_BUFFER,
  );
}

export function isDebriefUnlocked(
  totalPacksOpened: number,
  firstSsrResetPack: number | null,
): boolean {
  return totalPacksOpened >= getDebriefUnlockPack(firstSsrResetPack);
}

/**
 * Permanently lock `labOverride = true` whenever a player previews debrief early,
 * switches arms in the lab sandbox, or enters via `?preview=reviewer`.
 * Once true, it can never be reverted to false (protects ITT primary analysis set).
 */
export function applyLabOverride(
  state: Readonly<CommittedState>,
  now: number = Date.now(),
): CommittedState {
  if (state.labOverride) {
    return { ...state };
  }
  return {
    ...state,
    updatedAt: now,
    labOverride: true,
  };
}

/** Apply sandbox arm override on top of current arms, guaranteeing labOverride = true. */
export function overrideExperimentArm(
  currentArms: Readonly<ExperimentArms>,
  layerId: ExperimentLayerId,
  armId: string,
): { nextArms: ExperimentArms; labOverride: true } {
  return {
    nextArms: {
      ...currentArms,
      [layerId]: armId,
    },
    labOverride: true,
  };
}

// ============================================================================
// 4-Dimension Real-Time Local Psychological Profile (Zero Server PII)
// ============================================================================

export interface PackObservation {
  packOrdinal: number; // 1-based pack order in session
  tearMethod: TearMethod;
  fastMode: boolean;
  skipped: boolean;
  batchPacks: number;
  interPullMs: number | null;
  /** Pure decision interval excluding reveal animation duration (F5); preferred when available. */
  decisionInterPullMs?: number | null;
  ssrPityBefore: number;
}

export interface MicroLoopObservation {
  loopType: MicroLoopType;
}

export interface DrawExpectationSample {
  /** Exact expected probabilities for this card draw */
  pSrPlus: number;
  pSsrPlus: number;
  pUr: number;
  observedRarity: Rarity;
}

export interface LocalPsychProfileInput {
  packObservations: readonly PackObservation[];
  microLoopObservations: readonly MicroLoopObservation[];
  drawSamples: readonly DrawExpectationSample[];
}

export interface BinomialLuckMetric {
  observed: number;
  expected: number;
  stdDev: number;
  zScore: number;
}

export interface LocalPsychProfile {
  /** Dimension 1: Ritual vs Efficiency tendency */
  ritualVsEfficiency: {
    dragRate: number;
    fastOrSkipRate: number;
    medianInterPullMs: number | null;
    archetype: "ritualist" | "balanced" | "efficiency_hunter";
  };
  /** Dimension 2: Goal-Gradient & 50% Small-Area crossover (Koo & Fishbach 2012, arm x pity_half) */
  goalGradientSensitivity: {
    baselineMedianMs: number | null;
    nearPityMedianMs: number | null;
    speedupPct: number | null;
    firstHalfMedianMs: number | null;
    secondHalfMedianMs: number | null;
    halfShiftPct: number | null;
    sampleSufficient: boolean;
  };
  /** Anti-false-victory saturation check (D6-A: final 1/3 session drift & skip ramp) */
  saturationDiagnostic: {
    lateThirdMedianMs: number | null;
    earlyTwoThirdsMedianMs: number | null;
    lateThirdSkipRate: number;
    driftPct: number | null;
    satiationFlag: boolean;
  };
  /** Dimension 3: Zero-pack coping persona */
  zeroPackPersona: {
    persona:
      | "tactical_scout"
      | "craft_alchemist"
      | "sprint_opener"
      | "zen_collector";
    blitzCount: number;
    craftAndSupplyCount: number;
    multiPullCount: number;
  };
  /** Dimension 4: Empirical Luck Z-Score vs strict mathematical expectation (debunks gambler's fallacy) */
  luckZScore: {
    totalCards: number;
    srPlus: BinomialLuckMetric;
    ssrPlus: BinomialLuckMetric;
    ur: BinomialLuckMetric;
    compositeZ: number;
    percentile: number;
    verdict: "lucky" | "within_expected" | "unlucky";
  };
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid]!;
  }
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Abramowitz & Stegun 7.1.26 erf approximation (max error < 1.5e-7) for normal CDF percentile. */
function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

function computeBinomialMetric(
  observed: number,
  probabilities: readonly number[],
): BinomialLuckMetric {
  let expected = 0;
  let variance = 0;
  for (const pRaw of probabilities) {
    const p = Math.min(1, Math.max(0, pRaw));
    expected += p;
    variance += p * (1 - p);
  }
  const stdDev = Math.sqrt(variance);
  const zScore = stdDev > 1e-9 ? (observed - expected) / stdDev : 0;
  return {
    observed,
    expected: Math.round(expected * 1000) / 1000,
    stdDev: Math.round(stdDev * 1000) / 1000,
    zScore: Math.round(zScore * 100) / 100,
  };
}

/**
 * Compute all 4 dimensions of the local psychological debrief card cleanly in-browser
 * without transmitting any personal history to servers.
 */
export function computeLocalPsychProfile(
  input: LocalPsychProfileInput,
): LocalPsychProfile {
  const packs = input.packObservations;
  const loops = input.microLoopObservations;
  const draws = input.drawSamples;

  const getPureInterval = (p: PackObservation): number | null =>
    p.decisionInterPullMs !== undefined ? p.decisionInterPullMs : p.interPullMs;

  // 1. Ritual vs Efficiency
  const totalObs = packs.length;
  const dragCount = packs.filter((p) => p.tearMethod === "drag").length;
  const fastOrSkipCount = packs.filter((p) => p.fastMode || p.skipped).length;
  const validIntervals = packs
    .map(getPureInterval)
    .filter((ms): ms is number => ms !== null && Number.isFinite(ms) && ms > 0 && ms < 120_000);

  const dragRate = totalObs > 0 ? Math.round((dragCount / totalObs) * 1000) / 1000 : 0;
  const fastOrSkipRate =
    totalObs > 0 ? Math.round((fastOrSkipCount / totalObs) * 1000) / 1000 : 0;
  const medianInterPullMs = median(validIntervals);

  let archetype: "ritualist" | "balanced" | "efficiency_hunter" = "balanced";
  if (dragRate >= 0.55 && fastOrSkipRate <= 0.3) {
    archetype = "ritualist";
  } else if (fastOrSkipRate >= 0.55 || (medianInterPullMs !== null && medianInterPullMs < 1800)) {
    archetype = "efficiency_hunter";
  }

  // 2. Goal-Gradient & 50% Pity-Half Crossover (excludes first 3 packs onboarding ramp per R-05)
  const postOnboarding = packs
    .map((p) => ({ ...p, pureMs: getPureInterval(p) }))
    .filter(
      (p): p is PackObservation & { pureMs: number } =>
        p.packOrdinal > 3 &&
        p.pureMs !== null &&
        Number.isFinite(p.pureMs) &&
        p.pureMs > 0 &&
        p.pureMs < 120_000,
    );
  const baselineIntervals = postOnboarding
    .filter((p) => p.ssrPityBefore <= 20)
    .map((p) => p.pureMs);
  const nearPityIntervals = postOnboarding
    .filter((p) => p.ssrPityBefore >= 35)
    .map((p) => p.pureMs);

  const firstHalfIntervals = postOnboarding
    .filter((p) => p.ssrPityBefore < 25)
    .map((p) => p.pureMs);
  const secondHalfIntervals = postOnboarding
    .filter((p) => p.ssrPityBefore >= 25)
    .map((p) => p.pureMs);

  const baselineMedianMs = median(baselineIntervals);
  const nearPityMedianMs = median(nearPityIntervals);
  const firstHalfMedianMs = median(firstHalfIntervals);
  const secondHalfMedianMs = median(secondHalfIntervals);
  const sampleSufficient =
    baselineIntervals.length >= 2 && nearPityIntervals.length >= 2;
  const speedupPct =
    sampleSufficient &&
    baselineMedianMs !== null &&
    nearPityMedianMs !== null &&
    baselineMedianMs > 0
      ? Math.round(((baselineMedianMs - nearPityMedianMs) / baselineMedianMs) * 1000) /
        10
      : null;
  const halfShiftPct =
    firstHalfIntervals.length >= 2 &&
    secondHalfIntervals.length >= 2 &&
    firstHalfMedianMs !== null &&
    secondHalfMedianMs !== null &&
    firstHalfMedianMs > 0
      ? Math.round(((firstHalfMedianMs - secondHalfMedianMs) / firstHalfMedianMs) * 1000) /
        10
      : null;

  // 2b. Final 1/3 Saturation Diagnostic (D6-A anti-false-victory guardrail)
  const splitIdx = Math.floor((packs.length * 2) / 3);
  const earlyPacks = packs.slice(0, splitIdx);
  const latePacks = packs.slice(splitIdx);
  const earlyTwoThirdsMedianMs = median(
    earlyPacks
      .map(getPureInterval)
      .filter((ms): ms is number => ms !== null && Number.isFinite(ms) && ms > 0 && ms < 120_000),
  );
  const lateThirdMedianMs = median(
    latePacks
      .map(getPureInterval)
      .filter((ms): ms is number => ms !== null && Number.isFinite(ms) && ms > 0 && ms < 120_000),
  );
  const lateThirdSkipRate =
    latePacks.length > 0
      ? Math.round((latePacks.filter((p) => p.skipped).length / latePacks.length) * 1000) / 1000
      : 0;
  const driftPct =
    earlyTwoThirdsMedianMs !== null &&
    lateThirdMedianMs !== null &&
    earlyTwoThirdsMedianMs > 0 &&
    packs.length >= 9
      ? Math.round(((lateThirdMedianMs - earlyTwoThirdsMedianMs) / earlyTwoThirdsMedianMs) * 1000) /
        10
      : null;
  const satiationFlag =
    packs.length >= 9 &&
    ((driftPct !== null && driftPct >= 40) || lateThirdSkipRate >= 0.7);

  // 3. Zero-Pack Coping Persona
  const blitzCount = loops.filter((l) => l.loopType === "scouting_blitz").length;
  const craftAndSupplyCount = loops.filter(
    (l) =>
      l.loopType === "dust_craft" ||
      l.loopType === "ur_recast" ||
      l.loopType === "market_pick",
  ).length;
  const multiPullCount = packs.filter((p) => p.batchPacks >= 5).length;

  let persona:
    | "tactical_scout"
    | "craft_alchemist"
    | "sprint_opener"
    | "zen_collector" = "zen_collector";
  if (blitzCount >= 2 && blitzCount >= craftAndSupplyCount) {
    persona = "tactical_scout";
  } else if (craftAndSupplyCount >= 2) {
    persona = "craft_alchemist";
  } else if (multiPullCount >= 2 || fastOrSkipRate >= 0.6) {
    persona = "sprint_opener";
  }

  // 4. Empirical Luck Z-Score vs exact mathematical expectation
  let obsSrPlus = 0;
  let obsSsrPlus = 0;
  let obsUr = 0;
  const pSrPlusList: number[] = [];
  const pSsrPlusList: number[] = [];
  const pUrList: number[] = [];

  for (const d of draws) {
    pSrPlusList.push(d.pSrPlus);
    pSsrPlusList.push(d.pSsrPlus);
    pUrList.push(d.pUr);
    if (d.observedRarity === "SR" || d.observedRarity === "SSR" || d.observedRarity === "UR") {
      obsSrPlus += 1;
    }
    if (d.observedRarity === "SSR" || d.observedRarity === "UR") {
      obsSsrPlus += 1;
    }
    if (d.observedRarity === "UR") {
      obsUr += 1;
    }
  }

  const srPlus = computeBinomialMetric(obsSrPlus, pSrPlusList);
  const ssrPlus = computeBinomialMetric(obsSsrPlus, pSsrPlusList);
  const ur = computeBinomialMetric(obsUr, pUrList);

  // Weighted composite standardized luck Z (prioritizing SSR+ and UR rare events cleanly)
  const weights = [
    srPlus.stdDev > 1e-9 ? 0.25 : 0,
    ssrPlus.stdDev > 1e-9 ? 0.45 : 0,
    ur.stdDev > 1e-9 ? 0.3 : 0,
  ];
  const wSum = weights[0]! + weights[1]! + weights[2]!;
  const rawComposite =
    wSum > 0
      ? (srPlus.zScore * weights[0]! +
          ssrPlus.zScore * weights[1]! +
          ur.zScore * weights[2]!) /
        wSum
      : 0;
  const compositeZ = Math.round(rawComposite * 100) / 100;
  const percentile = Math.round(normalCdf(compositeZ) * 1000) / 10;

  let verdict: "lucky" | "within_expected" | "unlucky" = "within_expected";
  if (compositeZ >= 1.0) {
    verdict = "lucky";
  } else if (compositeZ <= -1.0) {
    verdict = "unlucky";
  }

  return {
    ritualVsEfficiency: {
      dragRate,
      fastOrSkipRate,
      medianInterPullMs,
      archetype,
    },
    goalGradientSensitivity: {
      baselineMedianMs,
      nearPityMedianMs,
      speedupPct,
      firstHalfMedianMs,
      secondHalfMedianMs,
      halfShiftPct,
      sampleSufficient,
    },
    saturationDiagnostic: {
      lateThirdMedianMs,
      earlyTwoThirdsMedianMs,
      lateThirdSkipRate,
      driftPct,
      satiationFlag,
    },
    zeroPackPersona: {
      persona,
      blitzCount,
      craftAndSupplyCount,
      multiPullCount,
    },
    luckZScore: {
      totalCards: draws.length,
      srPlus,
      ssrPlus,
      ur,
      compositeZ,
      percentile,
      verdict,
    },
  };
}
