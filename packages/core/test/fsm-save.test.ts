import { describe, expect, it } from "vitest";
import {
  CALM_REMINDER_PACK_THRESHOLD,
  MAX_FUTURE_TIMESTAMP_DRIFT_MS,
  cancelTear,
  commitTearAndOpen,
  completeSummary,
  createInitialFsmContext,
  createInitialState,
  createMulberry32,
  enterRevealing,
  exitOnRouteLeave,
  revealCardAt,
  revealNextFocusCard,
  sanitizeSave,
  skipAll,
  startTearing,
  updateTearProgress,
  type CommittedState,
} from "../src/index.js";
import { createTestCatalog } from "./fixtures.js";

describe("5-state pack opening FSM & dual-ledger zero-spoiler sync", () => {
  const catalog = createTestCatalog();

  it("runs IDLE -> TEARING -> ANTICIPATING -> REVEALING -> SUMMARY without spoiling XP/dust", () => {
    const rng = createMulberry32(101);
    const committed0 = createInitialState(1_700_000_000_000, rng);
    let ctx = createInitialFsmContext(committed0);

    expect(ctx.state).toBe("IDLE");
    expect(ctx.isNavLocked).toBe(false);

    // Tear & spring-back cancellation
    ctx = startTearing(ctx, "ow-core", 1);
    expect(ctx.state).toBe("TEARING");
    expect(ctx.isNavLocked).toBe(true);
    ctx = updateTearProgress(ctx, 0.3);
    expect(ctx.tearProgress).toBe(0.3);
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
    ctx = revealCardAt(ctx, committed1, 0);
    expect(ctx.state).toBe("REVEALING");
    expect(ctx.presented.revealedCardIndices).toEqual([0]);
    if (card0.deltaXp < 40) {
      expect(ctx.presented.xp).toBe(card0.deltaXp);
    }

    // Reveal remaining 2 cards -> automatically enters SUMMARY & syncs CommittedState
    ctx = revealNextFocusCard(ctx, committed1);
    ctx = revealNextFocusCard(ctx, committed1);
    expect(ctx.state).toBe("SUMMARY");
    expect(ctx.presented.level).toBe(committed1.level);
    expect(ctx.presented.xp).toBe(committed1.xp);
    expect(ctx.presented.dust).toBe(committed1.dust);

    const done = completeSummary(ctx, committed1);
    expect(done.nextCtx.state).toBe("IDLE");
    expect(done.nextCommitted.pendingRevealBatch).toBeNull();
  });

  it("focuses only 1-2 highlight cards on multi-open batches (cards_drawn >= 6) and supports skipAll", () => {
    const rng = createMulberry32(202);
    let committed = createInitialState(1_700_000_000_000, rng);
    committed = { ...committed, inventory: { "ow-core": 10 } };

    let ctx = createInitialFsmContext(committed);
    ctx = startTearing(ctx, "ow-core", 5); // 15 cards drawn
    const commitRes = commitTearAndOpen(ctx, committed, catalog, rng);
    expect(commitRes.batch.cardsDrawn).toBe(15);
    expect(commitRes.batch.highlightIndices.length).toBeGreaterThanOrEqual(1);
    expect(commitRes.batch.highlightIndices.length).toBeLessThanOrEqual(2);

    // Reveal only highlight cards -> jumps straight to SUMMARY without clicking 15 times
    ctx = enterRevealing(commitRes.nextCtx);
    for (let i = 0; i < commitRes.batch.highlightIndices.length; i++) {
      ctx = revealNextFocusCard(ctx, commitRes.nextCommitted);
    }
    expect(ctx.state).toBe("SUMMARY");
    expect(ctx.revealedMask.every(Boolean)).toBe(true);

    // Also test skipAll directly from ANTICIPATING
    let ctx2 = startTearing(ctx, "ow-core", 5);
    const commit2 = commitTearAndOpen(ctx2, commitRes.nextCommitted, catalog, rng);
    ctx2 = skipAll(commit2.nextCtx, commit2.nextCommitted);
    expect(ctx2.state).toBe("SUMMARY");
    expect(ctx2.skipped).toBe(true);
    expect(ctx2.presented.xp).toBe(commit2.nextCommitted.xp);
  });

  it("hydrates directly into SUMMARY on crash recovery and raises calm reminder at 120 packs", () => {
    const rng = createMulberry32(303);
    const committed0 = createInitialState(1_700_000_000_000, rng);
    let ctx = startTearing(createInitialFsmContext(committed0), "ow-core", 1);
    const commitRes = commitTearAndOpen(ctx, committed0, catalog, rng);

    // Simulate page refresh right after commit (pendingRevealBatch persisted)
    const recovered = createInitialFsmContext(commitRes.nextCommitted);
    expect(recovered.state).toBe("SUMMARY");
    expect(recovered.batch?.cardsDrawn).toBe(3);
    expect(recovered.presented.xp).toBe(commitRes.nextCommitted.xp);

    // Calm reminder triggers once sessionPacksOpened >= 120
    let marathonCommitted: CommittedState = {
      ...commitRes.nextCommitted,
      pendingRevealBatch: null,
      inventory: { "ow-core": CALM_REMINDER_PACK_THRESHOLD },
    };
    let marathonCtx = createInitialFsmContext(marathonCommitted);
    for (let i = 0; i < 12; i++) {
      marathonCtx = startTearing(marathonCtx, "ow-core", 10);
      const step = commitTearAndOpen(marathonCtx, marathonCommitted, catalog, rng);
      marathonCommitted = step.nextCommitted;
      marathonCtx = skipAll(step.nextCtx, marathonCommitted);
    }
    expect(marathonCtx.sessionPacksOpened).toBe(120);
    expect(marathonCtx.showCalmReminder).toBe(true);
  });
});

describe("Valibot save sanitizer (4-step pipeline)", () => {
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

  it("strips BOGUS_PACK / unknown cards, clamps out-of-range numbers, and clamps future timestamps", () => {
    const validCard = catalog.cards[0]!;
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
      wishlistCardId: "nonexistent@card",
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
    expect(res.state.wishlistCardId).toBeNull();
    expect(res.state.pity.srPity).toBe(24);
    expect(res.state.pity.ssrPity).toBe(49);
    expect(res.state.pity.urPity).toBe(149);
    expect(res.state.supply.stacks).toBe(6); // Lv.9999 cap is 6
    expect(res.state.supply.shelfPackIds).toHaveLength(6);
    expect(res.state.supply.shelfPackIds).not.toContain("BOGUS_PACK");
    expect(res.state.supply.lastAccrualAt).toBe(now + MAX_FUTURE_TIMESTAMP_DRIFT_MS);
    expect(res.state.createdAt).toBe(now + MAX_FUTURE_TIMESTAMP_DRIFT_MS);

    expect(res.warnings.ignoredPackIds).toContain("BOGUS_PACK");
    expect(res.warnings.ignoredCardIds).toContain("nonexistent@card");
    expect(res.warnings.clampedTimestamps).toContain("supply.lastAccrualAt");
  });
});
