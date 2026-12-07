import { describe, expect, it } from "vitest";
import {
  DUPLICATE_DUST,
  RARITY_ORDER,
  SR_HARD_PITY,
  SSR_HARD_PITY,
  SSR_SOFT_PITY_START,
  SUPPLY_RECHARGE_MS,
  UR_HARD_PITY,
  UR_SOFT_PITY_START,
  accrueSupplyStacks,
  applyScoutingBlitzReward,
  applyXpAndLevelUp,
  claimUltDraftChoice,
  computeCardDuplicateDust,
  computePityAdjustedSlotProbs,
  createInitialPityState,
  createInitialState,
  createMulberry32,
  evaluateTrophies,
  executeCraftRecipe,
  generateScoutingBlitz,
  generateUltDraftChoices,
  getSupplyMaxStacks,
  getUnlockedFeatures,
  openPacks,
  pickSupplySlot,
  redeemThemePackVoucher,
  refreshSupplyShelf,
  resolveEffectiveOdds,
  scoreScoutingBlitz,
  validateDreamRoster,
  type CommittedState,
  type DreamRosterState,
} from "../src/index.js";
import { createTestCatalog } from "./fixtures.js";

describe("dual-track pity, cap_ssr freeze, 50/50 UR & starter guarantee", () => {
  const catalog = createTestCatalog();

  it("enforces exact soft and hard pity probability thresholds", () => {
    const odds = resolveEffectiveOdds("ow-core", catalog);
    const base = odds.slotProbabilities[0];

    // SR hard pity at card 25 (srPity = 24 -> nextSr = 25)
    const srHard = computePityAdjustedSlotProbs(
      base,
      { ...createInitialPityState(), srPity: SR_HARD_PITY - 1 },
      odds.pityEligible,
    );
    expect(srHard.srHardActive).toBe(true);
    expect(srHard.probs.N).toBe(0);
    expect(srHard.probs.R).toBe(0);

    // SSR soft pity starts at card 35 (+2.5%/card) and hard pity at 50
    const ssrSoft35 = computePityAdjustedSlotProbs(
      base,
      { ...createInitialPityState(), ssrPity: SSR_SOFT_PITY_START - 1 },
      odds.pityEligible,
    );
    expect(ssrSoft35.ssrSoftActive).toBe(true);
    expect(ssrSoft35.probs.SSR).toBeCloseTo(base.SSR + 0.025, 10);

    const ssrHard50 = computePityAdjustedSlotProbs(
      base,
      { ...createInitialPityState(), ssrPity: SSR_HARD_PITY - 1 },
      odds.pityEligible,
    );
    expect(ssrHard50.ssrHardActive).toBe(true);
    expect(ssrHard50.probs.N + ssrHard50.probs.R + ssrHard50.probs.SR).toBe(0);

    // UR soft pity starts at card 100 (+0.4%/card) and hard pity at 150
    const urSoft100 = computePityAdjustedSlotProbs(
      base,
      { ...createInitialPityState(), urPity: UR_SOFT_PITY_START - 1 },
      odds.pityEligible,
    );
    expect(urSoft100.urSoftActive).toBe(true);
    expect(urSoft100.probs.UR).toBeCloseTo(base.UR + 0.004, 10);

    const urHard150 = computePityAdjustedSlotProbs(
      base,
      { ...createInitialPityState(), urPity: UR_HARD_PITY - 1 },
      odds.pityEligible,
    );
    expect(urHard150.urHardActive).toBe(true);
    expect(urHard150.probs.UR).toBe(1);
  });

  it("strictly freezes urPity on cap_ssr packs (region-apac) and never drops UR", () => {
    const rng = createMulberry32(42);
    let state = createInitialState(1_700_000_000_000, rng);
    state = {
      ...state,
      starterPacksOpened: 3,
      inventory: { "region-apac": 60 },
      pity: { ...state.pity, urPity: 148 }, // 2 away from UR hard pity!
    };

    for (let i = 0; i < 6; i++) {
      const res = openPacks(state, "region-apac", 10, catalog, rng, 1_700_000_000_000 + i);
      state = res.nextCommitted;
      expect(state.pity.urPity).toBe(148); // STRICTLY FROZEN!
      for (const rec of res.batch.cards) {
        expect(rec.card.rarity).not.toBe("UR");
      }
    }
  });

  it("applies 50/50 standard UR pool on fifty_fifty_standard packs (region-cn)", () => {
    const rng = createMulberry32(999);
    let themeHits = 0;
    let standardHits = 0;
    let state = createInitialState(1_700_000_000_000, rng);
    state = { ...state, starterPacksOpened: 3 };

    // Force 400 UR drops by setting urPity = 149 before each pack
    for (let i = 0; i < 400; i++) {
      state = {
        ...state,
        inventory: { "region-cn": 1 },
        pity: { ...state.pity, urPity: UR_HARD_PITY - 1 },
      };
      const res = openPacks(state, "region-cn", 1, catalog, rng, 1_700_000_000_000 + i);
      state = res.nextCommitted;
      const urCard = res.batch.cards.find((c) => c.card.rarity === "UR");
      expect(urCard).toBeDefined();
      if (urCard!.fromFiftyFiftyStandard) {
        standardHits += 1;
      } else {
        themeHits += 1;
        expect(urCard!.card.region).toBe("CN");
      }
    }

    const standardRatio = standardHits / (themeHits + standardHits);
    expect(standardRatio).toBeGreaterThan(0.42);
    expect(standardRatio).toBeLessThan(0.58);
  });

  it("enforces 70% unowned UR bias whenever unowned URs exist and grants 1 prism + 500 dust on duplicate UR", () => {
    const rng = createMulberry32(7070);
    const allUrs = catalog.cardsByRarity.UR;
    const halfOwnedCollection: Record<string, number> = {};
    for (let i = 0; i < Math.floor(allUrs.length / 2); i++) {
      halfOwnedCollection[allUrs[i]!.id] = 1;
    }

    let unownedHits = 0;
    let dupUrChecked = false;
    const trials = 600;

    for (let i = 0; i < trials; i++) {
      const state: CommittedState = {
        ...createInitialState(1_700_000_000_000, rng),
        starterPacksOpened: 3,
        collection: { ...halfOwnedCollection },
        inventory: { "ow-core": 1 },
        pity: { ...createInitialPityState(), urPity: UR_HARD_PITY - 1 },
      };
      const res = openPacks(state, "ow-core", 1, catalog, rng, 1_700_000_000_000 + i);
      const urRec = res.batch.cards.find((c) => c.card.rarity === "UR")!;
      if (urRec.isNew) {
        unownedHits += 1;
      } else if (!dupUrChecked) {
        expect(urRec.deltaPrisms).toBe(1);
        expect(urRec.deltaDust).toBe(500);
        dupUrChecked = true;
      }
    }

    const unownedRate = unownedHits / trials;
    expect(dupUrChecked).toBe(true);
    expect(unownedRate).toBeGreaterThan(0.64);
    expect(unownedRate).toBeLessThan(0.76);
  });

  it("applies transparent 3-pack starter guarantee: pack #1 SR+ and pack #3 SSR+", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = createMulberry32(seed * 1337);
      let state = createInitialState(1_700_000_000_000, rng);

      const p1 = openPacks(state, "ow-core", 1, catalog, rng, 1_700_000_001_000);
      expect(RARITY_ORDER[p1.batch.maxRarity]).toBeGreaterThanOrEqual(RARITY_ORDER.SR);
      state = p1.nextCommitted;

      const p2 = openPacks(state, "ow-core", 1, catalog, rng, 1_700_000_002_000);
      state = p2.nextCommitted;

      const p3 = openPacks(state, "ow-core", 1, catalog, rng, 1_700_000_003_000);
      expect(RARITY_ORDER[p3.batch.maxRarity]).toBeGreaterThanOrEqual(RARITY_ORDER.SSR);
    }
  });

  it("never triggers overloadReversal on N/R/SR and triggers ~18% on real SSR/UR", () => {
    const rng = createMulberry32(2026);
    let ssrUrCount = 0;
    let reversalCount = 0;
    let state = createInitialState(1_700_000_000_000, rng);
    state = { ...state, starterPacksOpened: 3 };

    for (let i = 0; i < 600; i++) {
      state = { ...state, inventory: { "ow-core": 10 } };
      const res = openPacks(state, "ow-core", 10, catalog, rng, 1_700_000_000_000 + i);
      state = res.nextCommitted;
      for (const c of res.batch.cards) {
        if (c.card.rarity === "SSR" || c.card.rarity === "UR") {
          ssrUrCount += 1;
          if (c.overloadReversal) reversalCount += 1;
        } else {
          expect(c.overloadReversal).toBe(false);
        }
      }
    }

    const rate = reversalCount / ssrUrCount;
    expect(ssrUrCount).toBeGreaterThan(500);
    expect(rate).toBeGreaterThan(0.14);
    expect(rate).toBeLessThan(0.22);
  });
});

describe("economy, crafting, supply station, ult draft, blitz, dream roster & trophies", () => {
  const catalog = createTestCatalog();

  it("grants monotonically increasing duplicate dust + UR prism and Lv.10 +15% bonus", () => {
    expect(DUPLICATE_DUST.N).toBe(10);
    expect(DUPLICATE_DUST.R).toBe(25);
    expect(DUPLICATE_DUST.SR).toBe(80);
    expect(DUPLICATE_DUST.SSR).toBe(250);
    expect(DUPLICATE_DUST.UR).toBe(500);
    expect(computeCardDuplicateDust("SSR", 5)).toBe(250);
    expect(computeCardDuplicateDust("SSR", 10)).toBe(288);

    // Deterministic level-up rewards: +1 core + 50 dust every level, +1 theme voucher every 5th level
    const lv = applyXpAndLevelUp(1, 0, 5000);
    expect(lv.level).toBeGreaterThanOrEqual(10);
    expect(lv.bonusCorePacks).toBe(lv.levelsGained);
    expect(lv.bonusDust).toBe(lv.levelsGained * 50);
    expect(lv.bonusThemeVouchers).toBe(Math.floor(lv.level / 5));

    expect(getUnlockedFeatures(1, 0).supplyAndForge).toBe(false);
    expect(getUnlockedFeatures(2, 1).supplyAndForge).toBe(true);
    expect(getUnlockedFeatures(3, 1).dreamRoster).toBe(true);
    expect(getUnlockedFeatures(4, 5).fastMode).toBe(true);
    expect(getUnlockedFeatures(8, 5).wishlist).toBe(true);
    expect(getUnlockedFeatures(10, 5).supplyCapSixAndDustBonus).toBe(true);
    expect(getSupplyMaxStacks(9)).toBe(4);
    expect(getSupplyMaxStacks(10)).toBe(6);
  });

  it("executes all dust/prism craft recipes and theme pack vouchers cleanly", () => {
    const rng = createMulberry32(77);
    let state: CommittedState = {
      ...createInitialState(1_700_000_000_000, rng),
      level: 5,
      dust: 2000,
      prisms: 2,
      themePackVouchers: 1,
    };

    const rCore = executeCraftRecipe(state, "craft-core-pack", catalog, { rng });
    expect(rCore.nextCommitted.dust).toBe(1900);
    expect(rCore.grantedPackId).toBe("ow-core");
    state = rCore.nextCommitted;

    const rTheme = executeCraftRecipe(state, "craft-theme-pack", catalog, {
      targetPackId: "region-kr",
      rng,
    });
    expect(rTheme.nextCommitted.dust).toBe(1680);
    expect(rTheme.nextCommitted.inventory["region-kr"]).toBe(1);
    state = rTheme.nextCommitted;

    const rElite = executeCraftRecipe(state, "craft-elite-pack", catalog, { rng });
    expect(rElite.nextCommitted.dust).toBe(1230);
    expect(rElite.nextCommitted.inventory["ow-elite"]).toBe(1);
    state = rElite.nextCommitted;

    const rSsr = executeCraftRecipe(state, "craft-unowned-ssr", catalog, { rng });
    expect(rSsr.grantedCard?.rarity).toBe("SSR");
    expect(rSsr.nextCommitted.collection[rSsr.grantedCard!.id]).toBe(1);
    state = rSsr.nextCommitted;

    const targetUr = catalog.cardsByRarity.UR[0]!;
    const rUr = executeCraftRecipe(state, "recast-unowned-ur", catalog, {
      targetCardId: targetUr.id,
      rng,
    });
    expect(rUr.grantedCard?.id).toBe(targetUr.id);
    expect(rUr.nextCommitted.prisms).toBe(0);
    expect(rUr.nextCommitted.collection[targetUr.id]).toBe(1);
    state = rUr.nextCommitted;

    // Cannot recast an already owned UR
    expect(() =>
      executeCraftRecipe({ ...state, prisms: 2 }, "recast-unowned-ur", catalog, {
        targetCardId: targetUr.id,
        rng,
      }),
    ).toThrow(/already owned/);

    // Redeem deterministic Lv.5 theme voucher
    state = redeemThemePackVoucher(state, "role-support");
    expect(state.themePackVouchers).toBe(0);
    expect(state.inventory["role-support"]).toBe(1);
  });

  it("handles Supply Station 6-pick-2, offline accrual, cap 4->6, and 180-dust 3rd pick", () => {
    const t0 = 1_700_000_000_000;
    const rng = createMulberry32(123);
    let state: CommittedState = {
      ...createInitialState(t0, rng),
      level: 2,
      dust: 200,
    };
    state.supply = { ...state.supply, stacks: 0, lastAccrualAt: t0 };

    // 25 minutes offline -> 3 stacks accrued (3 * 8min = 24min, 1min remainder preserved)
    const accrued = accrueSupplyStacks(state.supply, 2, t0 + 25 * 60_000);
    expect(accrued.stacks).toBe(3);
    expect(accrued.lastAccrualAt).toBe(t0 + 3 * SUPPLY_RECHARGE_MS);

    // 10 hours offline at Lv.2 caps at 4; at Lv.10 caps at 6
    expect(accrueSupplyStacks(state.supply, 2, t0 + 600 * 60_000).stacks).toBe(4);
    expect(accrueSupplyStacks(state.supply, 10, t0 + 600 * 60_000).stacks).toBe(6);

    // Execute 6-pick-2 + 180-dust 3rd pick + refresh
    state = { ...state, supply: accrued };
    const p1 = pickSupplySlot(state, 0, t0 + 25 * 60_000);
    expect(p1.nextCommitted.supply.stacks).toBe(2);
    expect(p1.dustSpent).toBe(0);
    const p2 = pickSupplySlot(p1.nextCommitted, 1, t0 + 25 * 60_000);
    expect(p2.nextCommitted.supply.stacks).toBe(2); // 2nd pick free!
    expect(p2.nextCommitted.supply.roundsClaimed).toBe(1);
    const p3 = pickSupplySlot(p2.nextCommitted, 2, t0 + 25 * 60_000);
    expect(p3.dustSpent).toBe(180);
    expect(p3.nextCommitted.dust).toBe(20);

    const refreshed = refreshSupplyShelf(p3.nextCommitted, rng, t0 + 25 * 60_000);
    expect(refreshed.supply.pickedIndices).toHaveLength(0);
    expect(refreshed.supply.shelfPackIds).toHaveLength(6);
  });

  it("runs Ult Draft 3-pick-1 (guaranteed SR+, counts pity, no luck-trophy cheese) and Scouting Blitz", () => {
    const rng = createMulberry32(555);
    let state: CommittedState = {
      ...createInitialState(1_700_000_000_000, rng),
      ultCharge: 100,
      pity: { ...createInitialPityState(), srPity: 10, standardLuckStreak: 2 },
    };

    const draft = generateUltDraftChoices(state, catalog, rng);
    expect(draft.choices).toHaveLength(3);
    for (const c of draft.choices) {
      expect(RARITY_ORDER[c.rarity]).toBeGreaterThanOrEqual(RARITY_ORDER.SR);
    }

    const claimed = claimUltDraftChoice(state, draft, 1, catalog);
    expect(claimed.nextCommitted.ultCharge).toBe(0);
    expect(claimed.nextCommitted.pity.srPity).toBe(0); // counts pity
    expect(claimed.nextCommitted.pity.standardLuckStreak).toBe(2); // guaranteed tier does NOT cheese lucky trophy!

    // Scouting Blitz 3 questions
    const blitz = generateScoutingBlitz(catalog, rng);
    expect(blitz.questions).toHaveLength(3);
    expect(blitz.questions[0]!.metric).toBe("ovr");
    for (const q of blitz.questions) {
      expect(q.valueA).not.toBe(q.valueB);
      expect(q.correctChoice).toBe(q.valueA > q.valueB ? "A" : "B");
    }

    const wrongAnswers = blitz.questions.map((q) =>
      q.correctChoice === "A" ? "B" : "A",
    ) as ["A" | "B", "A" | "B", "A" | "B"];
    const floorReward = scoreScoutingBlitz(blitz, wrongAnswers);
    expect(floorReward).toEqual({
      correctCount: 0,
      corePacksEarned: 1,
      ultChargeEarned: 15,
      dustEarned: 0,
    });

    const rightAnswers = blitz.questions.map((q) => q.correctChoice) as [
      "A" | "B",
      "A" | "B",
      "A" | "B",
    ];
    const perfectReward = scoreScoutingBlitz(blitz, rightAnswers);
    expect(perfectReward).toEqual({
      correctCount: 3,
      corePacksEarned: 2,
      ultChargeEarned: 35,
      dustEarned: 40,
    });

    const afterBlitz = applyScoutingBlitzReward(claimed.nextCommitted, perfectReward);
    expect(afterBlitz.totalBlitzPlayed).toBe(1);
    expect(afterBlitz.dust).toBe(claimed.nextCommitted.dust + 40);
    expect(afterBlitz.ultCharge).toBe(35);
  });

  it("validates 5v5 Dream Roster (role match, owned, no duplicate playerId) and computes all 4 chemistry classes", () => {
    const krUrs = catalog.cards.filter(
      (c) => c.region === "KR" && c.rarity === "UR",
    );
    const t1 = krUrs.find((c) => c.eligibleRoles.includes("TANK"))!;
    const d1 = krUrs.find(
      (c) => c.playerId !== t1.playerId && c.eligibleRoles.includes("DAMAGE"),
    )!;
    const d2 = krUrs.find(
      (c) =>
        c.playerId !== t1.playerId &&
        c.playerId !== d1.playerId &&
        c.eligibleRoles.includes("DAMAGE"),
    )!;
    const s1 = catalog.cards.find(
      (c) =>
        c.region === "KR" &&
        c.subRole === "Main Support" &&
        c.playerId !== t1.playerId &&
        c.playerId !== d1.playerId &&
        c.playerId !== d2.playerId,
    )!;
    const s2 = catalog.cards.find(
      (c) =>
        c.region === "KR" &&
        c.subRole === "Flex Support" &&
        c.playerId !== s1.playerId &&
        c.playerId !== t1.playerId &&
        c.playerId !== d1.playerId &&
        c.playerId !== d2.playerId,
    )!;

    const collection: Record<string, number> = {
      [t1.id]: 1,
      [d1.id]: 1,
      [d2.id]: 1,
      [s1.id]: 1,
      [s2.id]: 1,
      "kr_p_ur_1@owl-alt": 1,
    };

    const validRoster: DreamRosterState = {
      format: "5v5",
      rosterName: "KR Dynasty",
      slots: { T1: t1.id, T2: null, D1: d1.id, D2: d2.id, S1: s1.id, S2: s2.id },
    };

    const res = validateDreamRoster(validRoster, collection, catalog);
    expect(res.valid).toBe(true);
    expect(res.isComplete).toBe(true);
    expect(res.averageOvr).toBeGreaterThan(60);
    // Should activate dynasty_reunion (3 CR UR cards), national (5 KR), and role_axis (Main + Flex Support)
    expect(res.activeReactions.some((r) => r.kind === "dynasty_reunion")).toBe(
      true,
    );
    expect(res.activeReactions.some((r) => r.kind === "national_or_regional")).toBe(
      true,
    );
    expect(res.activeReactions.some((r) => r.kind === "role_axis")).toBe(true);

    // Test decade_span (all 4 eras: APEX, OWL, OWCS, OWWC)
    const tankApex = catalog.cards.find((c) => c.era === "APEX" && c.eligibleRoles.includes("TANK"))!;
    const dpsOwl = catalog.cards.find(
      (c) => c.era === "OWL" && c.eligibleRoles.includes("DAMAGE") && c.playerId !== tankApex.playerId,
    )!;
    const dpsOwcs = catalog.cards.find(
      (c) =>
        c.era === "OWCS" &&
        c.eligibleRoles.includes("DAMAGE") &&
        c.playerId !== tankApex.playerId &&
        c.playerId !== dpsOwl.playerId,
    )!;
    const supOwwc = catalog.cards.find(
      (c) =>
        c.era === "OWWC" &&
        c.eligibleRoles.includes("SUPPORT") &&
        c.playerId !== tankApex.playerId &&
        c.playerId !== dpsOwl.playerId &&
        c.playerId !== dpsOwcs.playerId,
    )!;
    const supExtra = catalog.cards.find(
      (c) =>
        c.eligibleRoles.includes("SUPPORT") &&
        c.playerId !== tankApex.playerId &&
        c.playerId !== dpsOwl.playerId &&
        c.playerId !== dpsOwcs.playerId &&
        c.playerId !== supOwwc.playerId,
    )!;
    const decadeRes = validateDreamRoster(
      {
        format: "5v5",
        rosterName: "Decade Span",
        slots: {
          T1: tankApex.id,
          T2: null,
          D1: dpsOwl.id,
          D2: dpsOwcs.id,
          S1: supOwwc.id,
          S2: supExtra.id,
        },
      },
      {
        [tankApex.id]: 1,
        [dpsOwl.id]: 1,
        [dpsOwcs.id]: 1,
        [supOwwc.id]: 1,
        [supExtra.id]: 1,
      },
      catalog,
    );
    expect(decadeRes.valid).toBe(true);
    expect(
      decadeRes.activeReactions.some(
        (r) => r.kind === "era_harmony" && r.code === "decade_span",
      ),
    ).toBe(true);

    // Reject duplicate playerId across two eras
    const cloneCard1 = catalog.cardById.get("kr_p_ur_1@apex") ?? catalog.cards.find((c) => c.playerId === "kr_p_ur_1" && c.id !== "kr_p_ur_1@owl-alt")!;
    const cloneCard2 = catalog.cardById.get("kr_p_ur_1@owl-alt")!;
    const dupRole = cloneCard1.eligibleRoles[0]!;
    const dupRoster: DreamRosterState = {
      format: "5v5",
      rosterName: "Clone Test",
      slots: {
        T1: dupRole === "TANK" ? cloneCard1.id : null,
        T2: null,
        D1: dupRole === "DAMAGE" ? cloneCard1.id : null,
        D2: dupRole === "DAMAGE" ? cloneCard2.id : null,
        S1: dupRole === "SUPPORT" ? cloneCard1.id : null,
        S2: dupRole === "SUPPORT" ? cloneCard2.id : null,
      },
    };
    if (dupRole === "TANK") {
      dupRoster.format = "6v6";
      dupRoster.slots.T2 = cloneCard2.id;
    }
    const dupCheck = validateDreamRoster(
      dupRoster,
      { [cloneCard1.id]: 1, [cloneCard2.id]: 1 },
      catalog,
    );
    expect(dupCheck.valid).toBe(false);
    expect(dupCheck.errors.some((e) => e.code === "DUPLICATE_PLAYER")).toBe(true);
  });

  it("evaluates honest trophies (unlucky 12/18/24, standard-only lucky streak, double_gold >=10 cards)", () => {
    const state: CommittedState = {
      ...createInitialState(1_700_000_000_000),
      totalPacksOpened: 10,
      pity: {
        ...createInitialPityState(),
        maxStandardNoSrStreak: 24,
        maxStandardLuckStreak: 3,
      },
    };
    const res = evaluateTrophies(
      state,
      catalog,
      ["pack_open"],
      { cardsDrawn: 15, ssrPlusInBatch: 2 },
      1_700_000_000_000,
    );
    expect(res.newlyUnlocked).toContain("unlucky_12");
    expect(res.newlyUnlocked).toContain("unlucky_18");
    expect(res.newlyUnlocked).toContain("unlucky_24");
    expect(res.newlyUnlocked).toContain("lucky_streak_3");
    expect(res.newlyUnlocked).toContain("double_gold_batch");

    // Elite packs MUST NOT increment standardLuckStreak
    const rng = createMulberry32(44);
    const eliteState: CommittedState = {
      ...createInitialState(1_700_000_000_000, rng),
      starterPacksOpened: 3,
      inventory: { "ow-elite": 5 },
    };
    const eliteRes = openPacks(eliteState, "ow-elite", 5, catalog, rng);
    expect(eliteRes.nextCommitted.pity.standardLuckStreak).toBe(0);
    expect(eliteRes.nextCommitted.pity.maxStandardLuckStreak).toBe(0);
  });
});
