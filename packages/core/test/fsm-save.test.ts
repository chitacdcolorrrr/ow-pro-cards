import { describe, expect, it } from "vitest";
import {
  CALM_REMINDER_PACK_THRESHOLD,
  MAX_FUTURE_TIMESTAMP_DRIFT_MS,
  acknowledgeChapterMilestone,
  cancelTear,
  commitTearAndOpen,
  completeSummary,
  createInitialFsmContext,
  createInitialState,
  createMulberry32,
  enterRevealing,
  enterSummaryFromClimax,
  evaluateTearRelease,
  exitOnRouteLeave,
  revealCardAt,
  revealNextFocusCard,
  sanitizeSave,
  shouldShowPositiveMicroBreather,
  skipAll,
  startTearing,
  updateTearProgress,
  type CommittedState,
} from "../src/index.js";
import { createTestCatalog } from "./fixtures.js";

describe("6-state pack opening FSM (CLIMAX_HOLD), tear thresholds & dual-ledger zero-spoiler sync", () => {
  const catalog = createTestCatalog();

  it("evaluates D1-A tear release gesture outcomes cleanly (tap / silent_cancel / rebound / commit)", () => {
    expect(evaluateTearRelease(0.02, 0.1)).toBe("tap");
    expect(evaluateTearRelease(0.1, 0.1)).toBe("silent_cancel");
    expect(evaluateTearRelease(0.22, 0.2)).toBe("rebound");
    expect(evaluateTearRelease(0.18, 0.7)).toBe("commit"); // flick >=15% & >=0.65 px/ms
    expect(evaluateTearRelease(0.3, 0.05)).toBe("commit"); // lock >=30%
  });

  it("runs IDLE -> TEARING -> ANTICIPATING -> REVEALING -> CLIMAX_HOLD -> SUMMARY without spoiling XP/dust", () => {
    const rng = createMulberry32(101);
    const committed0 = createInitialState(1_700_000_000_000, rng);
    let ctx = createInitialFsmContext(committed0);

    expect(ctx.state).toBe("IDLE");
    expect(ctx.isNavLocked).toBe(false);

    // Tear & spring-back cancellation
    ctx = startTearing(ctx, "ow-core", 1);
    expect(ctx.state).toBe("TEARING");
    expect(ctx.isNavLocked).toBe(true);
    ctx = updateTearProgress(ctx, 0.22);
    expect(ctx.tearProgress).toBe(0.22);
    ctx = cancelTear(ctx);
    expect(ctx.state).toBe("IDLE");
    expect(ctx.isNavLocked).toBe(false);

    // Commit tear -> ANTICIPATING
    ctx = startTearing(ctx, "ow-core", 1);
    const commitRes = commitTearAndOpen(ctx, committed0, catalog, rng, 1_700_000_001_000);
    ctx = commitRes.nextCtx;
    const committed1 = commitRes.nextCommitted;

    expect(ctx.state).toBe("ANTICIPATING");
    expect(ctx.isNavLocked).toBe(true);
    expect(committed1.pendingRevealBatch).not.toBeNull();
    // F5: every card carries exact usedProbabilities for honest Z-score
    for (const c of commitRes.batch.cards) {
      const sum =
        c.usedProbabilities.N +
        c.usedProbabilities.R +
        c.usedProbabilities.SR +
        c.usedProbabilities.SSR +
        c.usedProbabilities.UR;
      expect(sum).toBeCloseTo(1, 6);
    }
    // ZERO SPOILER: presented XP/level stays at pre-open values!
    expect(ctx.presented.level).toBe(committed0.level);
    expect(ctx.presented.xp).toBe(committed0.xp);
    expect(ctx.presented.dust).toBe(committed0.dust);
    // Navigation blocked during ANTICIPATING
    expect(() => exitOnRouteLeave(ctx, committed1)).toThrow(/locked/);

    // Enter REVEALING (nav unlocked)
    ctx = enterRevealing(ctx);
    expect(ctx.state).toBe("REVEALING");
    expect(ctx.isNavLocked).toBe(false);

    // Reveal card 0 -> presented increases by ONLY card 0's deltaXp
    const card0 = commitRes.batch.cards[0]!;
    ctx = revealCardAt(ctx, committed1, 0, 1_700_000_002_000);
    expect(ctx.state).toBe("REVEALING");
    expect(ctx.presented.revealedCardIndices).toEqual([0]);
    if (card0.deltaXp < 40) {
      expect(ctx.presented.xp).toBe(card0.deltaXp);
    }

    // F3: Revealing the final highlight card enters explicit CLIMAX_HOLD (never swallows final frame!)
    ctx = revealNextFocusCard(ctx, committed1, 1_700_000_003_000);
    ctx = revealNextFocusCard(ctx, committed1, 1_700_000_004_000);
    expect(ctx.state).toBe("CLIMAX_HOLD");
    expect(ctx.climaxCardIndex).toBe(2);
    expect(ctx.climaxEnteredAt).toBe(1_700_000_004_000);
    expect(ctx.presented.level).toBe(committed1.level);
    expect(ctx.presented.xp).toBe(committed1.xp);

    // Advance CLIMAX_HOLD -> SUMMARY
    ctx = enterSummaryFromClimax(ctx, committed1);
    expect(ctx.state).toBe("SUMMARY");
    expect(ctx.skipped).toBe(false);

    const done = completeSummary(ctx, committed1);
    expect(done.nextCtx.state).toBe("IDLE");
    expect(done.nextCommitted.pendingRevealBatch).toBeNull();
  });

  it("collapses all-duplicate N/R batches straight to SUMMARY (skipping CLIMAX_HOLD) & supports multi-open", () => {
    const rng = createMulberry32(202);
    let committed = createInitialState(1_700_000_000_000, rng);
    // Own every N and R card to trigger an all-dup N/R batch easily
    const fullLowCollection: Record<string, number> = {};
    for (const c of catalog.cards) {
      if (c.rarity === "N" || c.rarity === "R") fullLowCollection[c.id] = 1;
    }
    committed = {
      ...committed,
      starterPacksOpened: 3,
      collection: fullLowCollection,
      inventory: { "ow-core": 30 },
    };

    let sawAllDupLow = false;
    for (let i = 0; i < 20; i++) {
      let c = startTearing(createInitialFsmContext(committed), "ow-core", 1);
      const res = commitTearAndOpen(c, committed, catalog, rng);
      committed = { ...res.nextCommitted, pendingRevealBatch: null };
      if (res.batch.isAllDuplicateLowRarity) {
        sawAllDupLow = true;
        let rc = enterRevealing(res.nextCtx);
        for (let k = 0; k < res.batch.highlightIndices.length; k++) {
          rc = revealNextFocusCard(rc, res.nextCommitted);
        }
        // All-dup N/R goes straight to SUMMARY (silent matte ledger collapse M06)
        expect(rc.state).toBe("SUMMARY");
        break;
      }
    }
    expect(sawAllDupLow).toBe(true);

    // Multi-open (5 packs = 15 cards) focuses 1-2 highlights then enters CLIMAX_HOLD
    committed = { ...committed, collection: {}, inventory: { "ow-core": 10 } };
    let ctx = createInitialFsmContext(committed);
    ctx = startTearing(ctx, "ow-core", 5);
    const commitRes = commitTearAndOpen(ctx, committed, catalog, rng);
    expect(commitRes.batch.cardsDrawn).toBe(15);
    expect(commitRes.batch.highlightIndices.length).toBeGreaterThanOrEqual(1);
    expect(commitRes.batch.highlightIndices.length).toBeLessThanOrEqual(2);

    ctx = enterRevealing(commitRes.nextCtx);
    for (let i = 0; i < commitRes.batch.highlightIndices.length; i++) {
      ctx = revealNextFocusCard(ctx, commitRes.nextCommitted);
    }
    expect(ctx.state).toBe("CLIMAX_HOLD");
    expect(ctx.revealedMask.every(Boolean)).toBe(true);

    // skipAll from ANTICIPATING still skips directly to SUMMARY with skipped=true
    let ctx2 = startTearing(ctx, "ow-core", 5);
    const commit2 = commitTearAndOpen(ctx2, commitRes.nextCommitted, catalog, rng);
    ctx2 = skipAll(commit2.nextCtx, commit2.nextCommitted);
    expect(ctx2.state).toBe("SUMMARY");
    expect(ctx2.skipped).toBe(true);
    expect(ctx2.presented.xp).toBe(commit2.nextCommitted.xp);
  });

  it("hydrates to SUMMARY on crash recovery, fires 60/120 session chapters, and gates positive micro-breather", () => {
    const rng = createMulberry32(303);
    const committed0 = createInitialState(1_700_000_000_000, rng);
    let ctx = startTearing(createInitialFsmContext(committed0), "ow-core", 1);
    const commitRes = commitTearAndOpen(ctx, committed0, catalog, rng);

    const recovered = createInitialFsmContext(commitRes.nextCommitted);
    expect(recovered.state).toBe("SUMMARY");
    expect(recovered.batch?.cardsDrawn).toBe(3);

    // Positive micro-breather allowed on positive streak, forbidden on 3-batch drought
    expect(
      shouldShowPositiveMicroBreather({
        ...recovered,
        streakPacksSinceBreather: 6,
        recentBatchQualities: ["positive", "positive"],
      }),
    ).toBe(true);
    expect(
      shouldShowPositiveMicroBreather({
        ...recovered,
        streakPacksSinceBreather: 8,
        recentBatchQualities: ["positive", "drought", "drought", "drought"],
      }),
    ).toBe(false);

    // Chapter milestones at 60 & 120 bound strictly to sessionPacksOpened (F8)
    let marathonCommitted: CommittedState = {
      ...commitRes.nextCommitted,
      pendingRevealBatch: null,
      inventory: { "ow-core": CALM_REMINDER_PACK_THRESHOLD },
    };
    let marathonCtx = createInitialFsmContext(marathonCommitted);
    for (let i = 0; i < 6; i++) {
      marathonCtx = startTearing(marathonCtx, "ow-core", 10);
      const step = commitTearAndOpen(marathonCtx, marathonCommitted, catalog, rng);
      marathonCommitted = step.nextCommitted;
      marathonCtx = skipAll(step.nextCtx, marathonCommitted);
    }
    expect(marathonCtx.sessionPacksOpened).toBe(60);
    expect(marathonCtx.pendingChapterMilestone).toBe(60);
    marathonCtx = acknowledgeChapterMilestone(marathonCtx, 60);
    expect(marathonCtx.pendingChapterMilestone).toBeNull();

    for (let i = 0; i < 6; i++) {
      marathonCtx = startTearing(marathonCtx, "ow-core", 10);
      const step = commitTearAndOpen(marathonCtx, marathonCommitted, catalog, rng);
      marathonCommitted = step.nextCommitted;
      marathonCtx = skipAll(step.nextCtx, marathonCommitted);
    }
    expect(marathonCtx.sessionPacksOpened).toBe(120);
    expect(marathonCtx.showCalmReminder).toBe(true);
    expect(marathonCtx.pendingChapterMilestone).toBe(120);
  });
});

describe("Valibot save sanitizer (4-step pipeline + Dir1/2/3 extensions)", () => {
  const catalog = createTestCatalog();
  const now = 1_750_000_000_000;

  it("rejects corrupt JSON, newer unsupported schemaVersion, and NaN/Infinity", () => {
    const badJson = sanitizeSave("{not valid", catalog, { now });
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) expect(badJson.errorCode).toBe("INVALID_JSON");

    const futureVer = sanitizeSave({ schemaVersion: 99 }, catalog, { now });
    expect(futureVer.ok).toBe(false);
    if (!futureVer.ok) expect(futureVer.errorCode).toBe("UNSUPPORTED_VERSION");

    const nanSave = sanitizeSave(
      { schemaVersion: 1, dust: Number.NaN },
      catalog,
      { now },
    );
    expect(nanSave.ok).toBe(false);
    if (!nanSave.ok) expect(nanSave.errorCode).toBe("NON_FINITE_NUMBER");

    const infSave = sanitizeSave(
      { schemaVersion: 1, pity: { srPity: Number.POSITIVE_INFINITY } },
      catalog,
      { now },
    );
    expect(infSave.ok).toBe(false);
    if (!infSave.ok) expect(infSave.errorCode).toBe("NON_FINITE_NUMBER");
  });

  it("sanitizes bogus IDs, clamps audioVolume/restedPools/timestamps, and validates pendingUltDraft & imprints", () => {
    const validCard = catalog.cards[0]!;
    const srCards = catalog.cardsByRarity.SR.slice(0, 3);
    const nCard = catalog.cardsByRarity.N[0]!;

    const raw = {
      schemaVersion: 1,
      level: 999_999,
      xp: -50,
      dust: -10,
      ultCharge: 250,
      selectedPackId: "BOGUS_PACK",
      inventory: {
        "ow-core": 5,
        BOGUS_PACK: 99,
      },
      collection: {
        [validCard.id]: 2,
        "nonexistent@card": 4,
      },
      favorites: [validCard.id, "nonexistent@card", validCard.id],
      wishlistCardId: validCard.id, // legacy migration -> wishlistCardIds
      pity: {
        srPity: 999,
        ssrPity: 999,
        urPity: 999,
      },
      supply: {
        stacks: 50,
        lastAccrualAt: now + 999_999_999,
        shelfPackIds: ["BOGUS_PACK", "region-kr"],
        pickedIndices: [0, 99],
        pinnedSlotIndex: 0, // already picked -> cleared to null
        restedTicks: 99,
        restedPacks: 999,
        nonBlitzCdrUsedInCycleMs: 999_999,
      },
      pendingUltDraft: {
        cardIds: [srCards[0]!.id, srCards[1]!.id, srCards[2]!.id],
        createdAt: now + 999_999,
      },
      cardImprints: {
        [validCard.id]: "本命选手",
        [nCard.id]: "本命选手", // unowned -> dropped
      },
      preferences: {
        audioVolume: 1.8, // clamped to 1.0
      },
      createdAt: now + 500_000,
      updatedAt: now + 500_000,
    };

    const res = sanitizeSave(raw, catalog, { now });
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.state.level).toBe(9999);
    expect(res.state.xp).toBe(0);
    expect(res.state.dust).toBe(0);
    expect(res.state.ultCharge).toBe(100);
    expect(res.state.selectedPackId).toBe("ow-core");
    expect(res.state.inventory).toEqual({ "ow-core": 5 });
    expect(res.state.collection).toEqual({ [validCard.id]: 2 });
    expect(res.state.favorites).toEqual([validCard.id]);
    expect(res.state.wishlistCardIds).toEqual([validCard.id]);
    expect(res.state.wishlistCardId).toBe(validCard.id);
    expect(res.state.pity.srPity).toBe(24);
    expect(res.state.pity.ssrPity).toBe(49);
    expect(res.state.pity.urPity).toBe(149);
    expect(res.state.supply.stacks).toBe(6);
    expect(res.state.supply.pinnedSlotIndex).toBeNull();
    expect(res.state.supply.restedTicks).toBe(1);
    expect(res.state.supply.restedPacks).toBe(32); // Lv.9999 rested cap is 32
    expect(res.state.supply.lastAccrualAt).toBe(now + MAX_FUTURE_TIMESTAMP_DRIFT_MS);
    expect(res.state.pendingUltDraft?.cardIds).toEqual([
      srCards[0]!.id,
      srCards[1]!.id,
      srCards[2]!.id,
    ]);
    expect(res.state.cardImprints).toEqual({ [validCard.id]: "本命选手" });
    expect(res.state.preferences.audioVolume).toBe(1);
    expect(res.warnings.clampedFields).toContain("preferences.audioVolume");
    expect(res.warnings.ignoredPackIds).toContain("BOGUS_PACK");
    expect(res.warnings.ignoredCardIds).toContain("nonexistent@card");

    // Spoofed pendingUltDraft with an N card must be safely dropped
    const spoofed = sanitizeSave(
      {
        ...raw,
        pendingUltDraft: {
          cardIds: [nCard.id, srCards[1]!.id, srCards[2]!.id],
          createdAt: now,
        },
      },
      catalog,
      { now },
    );
    expect(spoofed.ok).toBe(true);
    if (spoofed.ok) {
      expect(spoofed.state.pendingUltDraft).toBeNull();
    }
  });
});
