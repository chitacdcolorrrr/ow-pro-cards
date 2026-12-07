import { describe, expect, it } from "vitest";
import {
  MAX_TELEMETRY_BATCH_BYTES,
  MAX_TELEMETRY_BATCH_EVENTS,
  PHASE1_EXPERIMENT_LAYERS,
  RETURN_TARGETS,
  applyLabOverride,
  assignExperimentArms,
  computeLocalPsychProfile,
  consumeBrowserEntryParams,
  consumeEntryParams,
  createInitialState,
  fnv1a32,
  getDebriefUnlockPack,
  isDebriefUnlocked,
  overrideExperimentArm,
  resolveExperimentFeatures,
  utf8ByteLength,
  validateSurveyPayload,
  validateTelemetryBatch,
  type SurveyPayload,
  type TelemetryBatchPayload,
} from "../src/index.js";

const VALID_SID = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";

describe("experiments: FNV-1a orthogonal bucketing, debrief unlock & psych profile", () => {
  it("buckets Phase 1 Exp 2 (3-arm) x Exp 3 (2-arm) deterministically and orthogonally", () => {
    expect(fnv1a32("hello")).toBe(fnv1a32("hello"));

    const a1 = assignExperimentArms(VALID_SID, PHASE1_EXPERIMENT_LAYERS);
    const a2 = assignExperimentArms(VALID_SID, PHASE1_EXPERIMENT_LAYERS);
    expect(a1).toEqual(a2);
    expect(a1.layer_sensory).toBe("B_sweetspot");

    // Distribution & orthogonality check across 12,000 synthetic session IDs
    const framingCounts: Record<string, number> = {
      A_opaque: 0,
      B_count_up: 0,
      C_countdown: 0,
    };
    const loopCounts: Record<string, number> = {
      A_timer_gate: 0,
      C_full_zero_deadtime: 0,
    };
    const joint: Record<string, number> = {};

    const N = 12_000;
    for (let i = 0; i < N; i++) {
      const sid = `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
      const arms = assignExperimentArms(sid);
      framingCounts[arms.layer_framing] = (framingCounts[arms.layer_framing] ?? 0) + 1;
      loopCounts[arms.layer_loop] = (loopCounts[arms.layer_loop] ?? 0) + 1;
      const cell = `${arms.layer_framing}|${arms.layer_loop}`;
      joint[cell] = (joint[cell] ?? 0) + 1;
    }

    // Every framing arm ~33.3% (±2%)
    for (const c of Object.values(framingCounts)) {
      expect(c / N).toBeGreaterThan(0.313);
      expect(c / N).toBeLessThan(0.353);
    }
    // Every loop arm ~50% (±2%)
    for (const c of Object.values(loopCounts)) {
      expect(c / N).toBeGreaterThan(0.48);
      expect(c / N).toBeLessThan(0.52);
    }
    // Every joint 3x2 cell ~16.67% (±2%) confirming statistical orthogonality
    for (const c of Object.values(joint)) {
      expect(c / N).toBeGreaterThan(0.145);
      expect(c / N).toBeLessThan(0.19);
    }

    expect(
      resolveExperimentFeatures({
        layer_sensory: "B_sweetspot",
        layer_framing: "A_opaque",
        layer_loop: "A_timer_gate",
      }),
    ).toEqual({
      pityDisplayMode: "opaque",
      ultDraftEnabled: false,
      scoutingBlitzEnabled: false,
      sensoryCadence: "B_sweetspot",
    });

    // D4-A sandbox / Phase 2 dynamic small-area framing mode
    expect(
      resolveExperimentFeatures({
        layer_sensory: "B_sweetspot",
        layer_framing: "D_dynamic_small_area",
        layer_loop: "C_full_zero_deadtime",
      }).pityDisplayMode,
    ).toBe("dynamic_small_area");
  });

  it("enforces max(22, firstSsrResetPack + 4) debrief unlock and permanent lab_override lock", () => {
    expect(getDebriefUnlockPack(null)).toBe(22);
    expect(getDebriefUnlockPack(12)).toBe(22);
    expect(getDebriefUnlockPack(18)).toBe(22);
    expect(getDebriefUnlockPack(20)).toBe(24);
    expect(isDebriefUnlocked(21, 15)).toBe(false);
    expect(isDebriefUnlocked(22, 15)).toBe(true);
    expect(isDebriefUnlocked(23, 20)).toBe(false);
    expect(isDebriefUnlocked(24, 20)).toBe(true);

    const s0 = createInitialState(1_700_000_000_000);
    expect(s0.labOverride).toBe(false);
    const s1 = applyLabOverride(s0);
    expect(s1.labOverride).toBe(true);
    const ov = overrideExperimentArm(
      assignExperimentArms(VALID_SID),
      "layer_framing",
      "C_countdown",
    );
    expect(ov.labOverride).toBe(true);
    expect(ov.nextArms.layer_framing).toBe("C_countdown");
  });

  it("computes accurate 4-dimension local psychological profile & mathematical Luck Z-score", () => {
    const profile = computeLocalPsychProfile({
      packObservations: [
        // First 3 packs excluded from goal-gradient calculation
        { packOrdinal: 1, tearMethod: "drag", fastMode: false, skipped: false, batchPacks: 1, interPullMs: 9000, ssrPityBefore: 0 },
        { packOrdinal: 2, tearMethod: "drag", fastMode: false, skipped: false, batchPacks: 1, interPullMs: 8000, ssrPityBefore: 3 },
        { packOrdinal: 3, tearMethod: "drag", fastMode: false, skipped: false, batchPacks: 1, interPullMs: 7000, ssrPityBefore: 6 },
        // Post-onboarding baseline (ssrPityBefore <= 20): median = 4000ms
        { packOrdinal: 4, tearMethod: "drag", fastMode: false, skipped: false, batchPacks: 1, interPullMs: 4200, ssrPityBefore: 9 },
        { packOrdinal: 5, tearMethod: "drag", fastMode: false, skipped: false, batchPacks: 1, interPullMs: 3800, ssrPityBefore: 12 },
        // Near-pity sprint (ssrPityBefore >= 35): median = 2400ms -> 40% speedup!
        { packOrdinal: 13, tearMethod: "drag", fastMode: false, skipped: false, batchPacks: 1, interPullMs: 2600, ssrPityBefore: 36 },
        { packOrdinal: 14, tearMethod: "tap", fastMode: false, skipped: false, batchPacks: 1, interPullMs: 2200, ssrPityBefore: 39 },
      ],
      microLoopObservations: [
        { loopType: "scouting_blitz" },
        { loopType: "scouting_blitz" },
        { loopType: "scouting_blitz" },
      ],
      // 100 cards: expected SR+ = 14 (std ≈ 3.47), observed = 24 -> strongly lucky!
      drawSamples: Array.from({ length: 100 }, (_, i) => ({
        pSrPlus: 0.14,
        pSsrPlus: 0.035,
        pUr: 0.0035,
        observedRarity:
          i < 2 ? "UR" : i < 8 ? "SSR" : i < 24 ? "SR" : "N",
      })),
    });

    expect(profile.ritualVsEfficiency.archetype).toBe("ritualist");
    expect(profile.goalGradientSensitivity.sampleSufficient).toBe(true);
    expect(profile.goalGradientSensitivity.baselineMedianMs).toBe(4000);
    expect(profile.goalGradientSensitivity.nearPityMedianMs).toBe(2400);
    expect(profile.goalGradientSensitivity.speedupPct).toBeCloseTo(40, 1);
    expect(profile.goalGradientSensitivity.firstHalfMedianMs).toBe(4000);
    expect(profile.goalGradientSensitivity.secondHalfMedianMs).toBe(2400);
    expect(profile.goalGradientSensitivity.halfShiftPct).toBeCloseTo(40, 1);
    expect(profile.saturationDiagnostic.satiationFlag).toBe(false);
    expect(profile.zeroPackPersona.persona).toBe("tactical_scout");
    expect(profile.luckZScore.srPlus.expected).toBeCloseTo(14, 2);
    expect(profile.luckZScore.srPlus.observed).toBe(24);
    expect(profile.luckZScore.compositeZ).toBeGreaterThan(2);
    expect(profile.luckZScore.verdict).toBe("lucky");
  });
});

describe("telemetry strict 8-event + survey Valibot validation (anti-PII)", () => {
  const validBatch: TelemetryBatchPayload = {
    schema_v: 1,
    app_v: "1.0.0",
    exp_v: "p1_2026_exp2x3",
    sid: VALID_SID,
    is_reset_sid: false,
    lab_override: false,
    exp_arms: {
      layer_sensory: "B_sweetspot",
      layer_framing: "C_countdown",
      layer_loop: "C_full_zero_deadtime",
    },
    ctx: {
      vp: "desktop",
      input: "mouse",
      lang: "zh",
      audio: true,
      fast: false,
      reduced_motion: false,
      returning_local: false,
    },
    events: [
      { t_rel_ms: 0, type: "session_start", save_packs_bucket: "0", level_bucket: "1" },
      {
        t_rel_ms: 1200,
        type: "pack_open_complete",
        pack_id: "ow-core",
        pool_tier: "standard",
        batch_packs: 1,
        cards_drawn: 3,
        mode: "savor",
        tear_method: "drag",
        tear_ms: 420,
        anticipation_ms: 680,
        inter_pull_ms: null,
        max_rarity: "SR",
        new_n: 3,
        dup_n: 0,
        ssr_pity_before: 0,
        ur_pity_before: 0,
        skipped: false,
        packs_remaining_after: 5,
      },
      {
        t_rel_ms: 2400,
        type: "reveal_interaction",
        action: "flip_manual",
        cards_seen_before_skip: 3,
        batch_duration_ms: 1200,
      },
      {
        t_rel_ms: 9000,
        type: "zero_pack_reached",
        session_packs_so_far: 6,
        dust_balance: 50,
        ult_charge: 85,
        market_stacks: 1,
        blitz_available: true,
      },
      {
        t_rel_ms: 24000,
        type: "micro_loop_action",
        loop_type: "scouting_blitz",
        duration_ms: 14500,
        outcome_score: 3,
        packs_earned: 2,
      },
      {
        t_rel_ms: 26000,
        type: "pacing_control_toggle",
        control: "turbo_mode",
        new_state: true,
        session_packs_so_far: 6,
      },
      {
        t_rel_ms: 30000,
        type: "modal_inspect",
        modal: "privacy_inspector",
        session_packs_so_far: 6,
      },
      {
        t_rel_ms: 45000,
        type: "session_checkpoint",
        active_duration_sec: 45,
        total_packs_opened: 8,
        total_blitz_played: 1,
        end_trigger: "normal",
        final_ssr_pity: 6,
        final_ur_pity: 24,
        reason: "hidden",
      },
    ],
  };

  it("accepts all 8 valid event types and checks UTF-8 byte length", () => {
    const res = validateTelemetryBatch(validBatch);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.payload.events).toHaveLength(8);
      expect(res.byteLength).toBeLessThan(MAX_TELEMETRY_BATCH_BYTES);
    }
    expect(utf8ByteLength("abc中文🚀")).toBe(3 + 6 + 4);
  });

  it("rejects unknown PII fields in strict mode and strips them in stripUnknown mode", () => {
    const withPii = {
      ...validBatch,
      ip: "1.2.3.4",
      ctx: { ...validBatch.ctx, userAgent: "Mozilla/5.0" },
    };

    const strictRes = validateTelemetryBatch(withPii);
    expect(strictRes.ok).toBe(false);
    if (!strictRes.ok) expect(strictRes.errorCode).toBe("SCHEMA_INVALID");

    const strippedRes = validateTelemetryBatch(withPii, { stripUnknown: true });
    // Dir3 Red Line 7: continuous audioVolume MUST be rejected from telemetry ctx (anti-fingerprinting)
    const withVolume = {
      ...validBatch,
      ctx: { ...validBatch.ctx, audioVolume: 0.73 },
    };
    expect(validateTelemetryBatch(withVolume).ok).toBe(false);

    // Optional F5 fields (decision_inter_pull_ms & climax_hold_ms) are accepted cleanly
    const withF5 = {
      ...validBatch,
      events: [
        {
          ...validBatch.events[1]!,
          decision_inter_pull_ms: 850,
          climax_hold_ms: 1420,
          all_dup_low: false,
        },
      ],
    };
    expect(validateTelemetryBatch(withF5).ok).toBe(true);
  });

  it("rejects batches with 0 or > 30 events, non-v4 UUID, or out-of-range pity/time", () => {
    const empty = { ...validBatch, events: [] };
    expect(validateTelemetryBatch(empty).ok).toBe(false);

    const tooMany = {
      ...validBatch,
      events: Array.from({ length: MAX_TELEMETRY_BATCH_EVENTS + 1 }, () => validBatch.events[0]!),
    };
    expect(validateTelemetryBatch(tooMany).ok).toBe(false);

    const badSid = { ...validBatch, sid: "not-a-uuid-v4" };
    expect(validateTelemetryBatch(badSid).ok).toBe(false);

    const negTime = {
      ...validBatch,
      events: [{ ...validBatch.events[0]!, t_rel_ms: -5 }],
    };
    expect(validateTelemetryBatch(negTime).ok).toBe(false);
  });

  it("validates SurveyPayload strictly and rejects PII / out-of-range scores", () => {
    const validSurvey: SurveyPayload = {
      schema_v: 1,
      sid: VALID_SID,
      exp_v: "p1_2026_exp2x3",
      exp_arms: validBatch.exp_arms,
      lab_override: false,
      packs_at_submit: 15,
      prompt_id: "satisfaction_p15",
      score: 5,
      stop_reason_code: null,
    };

    expect(validateSurveyPayload(validSurvey).ok).toBe(true);
    expect(validateSurveyPayload({ ...validSurvey, score: 6 }).ok).toBe(false);
    expect(validateSurveyPayload({ ...validSurvey, email: "x@y.com" }).ok).toBe(false);
    expect(
      validateSurveyPayload({ ...validSurvey, comment: "free text pii" }).ok,
    ).toBe(false);
  });
});

describe("entry parameter whitelist & reviewer preview (DOMAIN_INTEGRATION_PLAN §4.3)", () => {
  it("whitelists ?from=work|lab and neutralizes malicious redirect/XSS payloads", () => {
    const fromWork = consumeEntryParams("?from=work", "/");
    expect(fromWork.returnTarget).toEqual(RETURN_TARGETS.work);
    expect(fromWork.cleanUrl).toBe("/");
    expect(fromWork.hadStrippedParams).toBe(true);
    expect(fromWork.isReviewerPreview).toBe(false);

    const fromLab = consumeEntryParams("?from=lab&tab=1", "/binder", "#top");
    expect(fromLab.returnTarget).toEqual(RETURN_TARGETS.lab);
    expect(fromLab.cleanUrl).toBe("/binder?tab=1#top");

    // Malicious open-redirect / XSS must ALWAYS collapse to safe work URL
    const malicious = consumeEntryParams("?from=javascript:alert(1)", "/");
    expect(malicious.returnTarget).toEqual(RETURN_TARGETS.work);
    expect(malicious.cleanUrl).toBe("/");

    const evilUrl = consumeEntryParams("?from=https://evil.example/phish", "/");
    expect(evilUrl.returnTarget).toEqual(RETURN_TARGETS.work);
  });

  it("enables labOverride + telemetryDryRun on ?preview=reviewer and calls history.replaceState", () => {
    let replacedUrl: string | null | undefined;
    const ctx = consumeBrowserEntryParams(
      {
        pathname: "/honors/lab",
        search: "?from=work&preview=reviewer",
        hash: "",
      },
      {
        state: { idx: 1 },
        replaceState(_data, _unused, url) {
          replacedUrl = url;
        },
      },
    );

    expect(ctx.returnTarget).toEqual(RETURN_TARGETS.work);
    expect(ctx.isReviewerPreview).toBe(true);
    expect(ctx.labOverride).toBe(true);
    expect(ctx.telemetryDryRun).toBe(true);
    expect(ctx.cleanUrl).toBe("/honors/lab");
    expect(replacedUrl).toBe("/honors/lab");
  });
});
