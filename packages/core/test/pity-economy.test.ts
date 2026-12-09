import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACTIVE_CDR_BLITZ_GOLD_MS,
  ACTIVE_CDR_BLITZ_MASTER_MS,
  ACTIVE_CDR_NON_BLITZ_CYCLE_CAP_MS,
  ACTIVE_CDR_NON_BLITZ_MS,
  DUPLICATE_DUST,
  RARITY_ORDER,
  SR_HARD_PITY,
  SSR_HARD_PITY,
  SSR_MIDPOINT_RELAY_DUST,
  SSR_SOFT_PITY_START,
  SUPPLY_RECHARGE_MS,
  UR_HARD_PITY,
  UR_SOFT_PITY_START,
  accrueSupplyStacks,
  applyActiveSupplyCdr,
  applyScoutingBlitzReward,
  applyXpAndLevelUp,
  buildCatalogIndex,
  buildRedactedScoutNote,
  claimRestedHarvestPack,
  claimUltDraftChoice,
  computeCardDuplicateDust,
  computePityAdjustedSlotProbs,
  computeSupplyShelfHint,
  computeUltSetFitTag,
  createInitialPityState,
  createInitialState,
  createMulberry32,
  decodeColumnarCatalog,
  evaluateMicroFolio,
  evaluateTrophies,
  executeCraftRecipe,
  generateNostalgiaCoachBrief,
  generateScoutingBlitz,
  getBlitzTier,
  getLiveSoftPityRates,
  getSupplyMaxStacks,
  getSupplyRestedMaxPacks,
  getUnlockedFeatures,
  markCardLoreRead,
  openOrResumeUltDraft,
  openPacks,
  pickSupplySlot,
  rankMicroFolios,
  recommendBestPackForCard,
  redeemThemePackVoucher,
  refreshSupplyShelf,
  resolveEffectiveOdds,
  rollSingleCardWithPity,
  scoreScoutingBlitz,
  sealCompletedFolio,
  stampCardImprint,
  toggleSupplyPinSlot,
  toggleWishlistCard,
  validateDreamRoster,
  getPackCardPool,
  groupPoolByRarity,
  DEFAULT_PACK_DEFINITIONS,
  type ColumnarCatalogV1,
  type CommittedState,
  type DreamRosterState,
  type MicroFolio,
} from "../src/index.js";
import { createTestCatalog } from "./fixtures.js";

describe("dual-track pity, F6 hard-pity no-overload, D4-A 150-pull theme lock & 25-pull relay", () => {
  const catalog = createTestCatalog();

  it("enforces exact soft/hard pity thresholds and live soft-pity rate readout", () => {
    const odds = resolveEffectiveOdds("ow-core", catalog);
    const base = odds.slotProbabilities[0];

    const srHard = computePityAdjustedSlotProbs(
      base,
      { ...createInitialPityState(), srPity: SR_HARD_PITY - 1 },
      odds.pityEligible,
    );
    expect(srHard.srHardActive).toBe(true);
    expect(srHard.probs.N).toBe(0);
    expect(srHard.probs.R).toBe(0);

    const ssrSoft35 = computePityAdjustedSlotProbs(
      base,
      { ...createInitialPityState(), ssrPity: SSR_SOFT_PITY_START - 1 },
      odds.pityEligible,
    );
    expect(ssrSoft35.ssrSoftActive).toBe(true);
    expect(ssrSoft35.probs.SSR).toBeCloseTo(base.SSR + 0.025, 10);

    const liveSoft = getLiveSoftPityRates(odds, {
      ...createInitialPityState(),
      ssrPity: 40,
    });
    expect(liveSoft.ssrSoftActive).toBe(true);
    expect(liveSoft.liveSsrRate).toBeGreaterThan(liveSoft.baseSsrRate + 0.14);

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
      pity: { ...state.pity, urPity: 148 },
    };

    for (let i = 0; i < 6; i++) {
      const res = openPacks(state, "region-apac", 10, catalog, rng, 1_700_000_000_000 + i);
      state = res.nextCommitted;
      expect(state.pity.urPity).toBe(148);
      for (const rec of res.batch.cards) {
        expect(rec.card.rarity).not.toBe("UR");
      }
    }
  });

  it("D4-A: keeps 50/50 split on normal/soft UR draws in region-cn, but locks 100% theme UR at 150 hard pity", () => {
    const rng = createMulberry32(999);
    const cnPack = DEFAULT_PACK_DEFINITIONS.find((p) => p.id === "region-cn")!;
    const cnOdds = resolveEffectiveOdds(cnPack, catalog);
    const cnPoolByRarity = groupPoolByRarity(getPackCardPool(cnPack, catalog));

    // 1. 150-pull hard UR pity: 100% locked to CN theme URs (0 fromFiftyFiftyStandard) + F6 0 overload!
    for (let i = 0; i < 200; i++) {
      const roll = rollSingleCardWithPity({
        pity: { ...createInitialPityState(), urPity: UR_HARD_PITY - 1 },
        resolvedOdds: cnOdds,
        packPoolByRarity: cnPoolByRarity,
        allCatalogUrCards: catalog.cardsByRarity.UR,
        ownedCollection: {},
        slotIndex: 2,
        currentPackNumber: i + 1,
        rng,
      });
      expect(roll.card.rarity).toBe("UR");
      expect(roll.triggeredPity).toBe("ur_hard");
      expect(roll.fromFiftyFiftyStandard).toBe(false);
      expect(roll.card.region).toBe("CN");
      expect(roll.overloadReversal).toBe(false); // F6 hard pity P=1 MUST NEVER overload!
    }

    // 2. Non-hard-pity UR draws on fifty_fifty_standard still split ~50/50
    let standardHits = 0;
    let totalUr = 0;
    for (let i = 0; i < 120_000 && totalUr < 400; i++) {
      const roll = rollSingleCardWithPity({
        pity: { ...createInitialPityState(), urPity: UR_SOFT_PITY_START + 25 },
        resolvedOdds: cnOdds,
        packPoolByRarity: cnPoolByRarity,
        allCatalogUrCards: catalog.cardsByRarity.UR,
        ownedCollection: {},
        slotIndex: 2,
        currentPackNumber: i + 1,
        rng,
      });
      if (roll.card.rarity === "UR") {
        totalUr += 1;
        if (roll.fromFiftyFiftyStandard) standardHits += 1;
      }
    }
    expect(totalUr).toBe(400);
    const ratio = standardHits / totalUr;
    expect(ratio).toBeGreaterThan(0.42);
    expect(ratio).toBeLessThan(0.58);
  });

  it("F6: strictly disables 18% overloadReversal on ssr_hard & ur_hard while keeping ~18% on non-hard SSR/UR", () => {
    const rng = createMulberry32(2026);
    const corePack = DEFAULT_PACK_DEFINITIONS[0]!;
    const coreOdds = resolveEffectiveOdds(corePack, catalog);
    const corePoolByRarity = groupPoolByRarity(getPackCardPool(corePack, catalog));

    // 300 hard SSR pity rolls -> 0 overload reversals
    for (let i = 0; i < 300; i++) {
      const roll = rollSingleCardWithPity({
        pity: { ...createInitialPityState(), ssrPity: SSR_HARD_PITY - 1 },
        resolvedOdds: coreOdds,
        packPoolByRarity: corePoolByRarity,
        allCatalogUrCards: catalog.cardsByRarity.UR,
        ownedCollection: {},
        slotIndex: 0,
        currentPackNumber: i + 1,
        rng,
      });
      if (roll.triggeredPity === "ssr_hard") {
        expect(roll.overloadReversal).toBe(false);
      }
    }

    // Standard openPacks non-hard SSR/UR -> ~18% overload
    let nonHardSsrUr = 0;
    let reversals = 0;
    let state = { ...createInitialState(1_700_000_000_000, rng), starterPacksOpened: 3 };
    for (let i = 0; i < 500; i++) {
      state = { ...state, inventory: { "ow-core": 10 } };
      const res = openPacks(state, "ow-core", 10, catalog, rng, 1_700_000_000_000 + i);
      state = res.nextCommitted;
      for (const c of res.batch.cards) {
        if (c.triggeredPity === "ssr_hard" || c.triggeredPity === "ur_hard") {
          expect(c.overloadReversal).toBe(false);
        } else if (c.card.rarity === "SSR" || c.card.rarity === "UR") {
          nonHardSsrUr += 1;
          if (c.overloadReversal) reversals += 1;
        } else {
          expect(c.overloadReversal).toBe(false);
        }
      }
    }
    const rate = reversals / nonHardSsrUr;
    expect(rate).toBeGreaterThan(0.14);
    expect(rate).toBeLessThan(0.22);
  });

  it("D4-A: grants deterministic +30 dust at 25-pull SSR midpoint relay and tracks packsSinceSsrReset", () => {
    const rng = createMulberry32(31415);
    let hitRelay = false;
    let sawReset = false;

    for (let seed = 1; seed <= 40 && (!hitRelay || !sawReset); seed++) {
      const r = createMulberry32(seed * 7919);
      let st: CommittedState = {
        ...createInitialState(1_700_000_000_000, r),
        starterPacksOpened: 3,
        pity: { ...createInitialPityState(), ssrPity: 23 },
        inventory: { "ow-core": 2 },
      };
      const res1 = openPacks(st, "ow-core", 1, catalog, r);
      if (res1.batch.ssrMidpointRelayHit) {
        hitRelay = true;
        expect(res1.batch.relayDustGranted).toBe(SSR_MIDPOINT_RELAY_DUST);
      }
      if (res1.nextCommitted.pity.packsSinceSsrReset === 0) {
        sawReset = true;
        const res2 = openPacks(res1.nextCommitted, "ow-core", 1, catalog, r);
        const hadSsr = res2.batch.cards.some(
          (c) => RARITY_ORDER[c.card.rarity] >= RARITY_ORDER.SSR,
        );
        if (!hadSsr) {
          expect(res2.nextCommitted.pity.packsSinceSsrReset).toBe(1);
        }
      }
    }
    expect(hitRelay).toBe(true);
    expect(sawReset).toBe(true);
  });

  it("enforces 70% unowned UR bias and starter 3-pack guarantee", () => {
    const rng = createMulberry32(7070);
    const allUrs = catalog.cardsByRarity.UR;
    const halfOwnedCollection: Record<string, number> = {};
    for (let i = 0; i < Math.floor(allUrs.length / 2); i++) {
      halfOwnedCollection[allUrs[i]!.id] = 1;
    }
    let unownedHits = 0;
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
      if (urRec.isNew) unownedHits += 1;
    }
    expect(unownedHits / trials).toBeGreaterThan(0.64);
    expect(unownedHits / trials).toBeLessThan(0.76);

    // Starter guarantee: pack #1 SR+, pack #3 SSR+
    for (let seed = 1; seed <= 15; seed++) {
      const r = createMulberry32(seed * 1337);
      let s = createInitialState(1_700_000_000_000, r);
      const p1 = openPacks(s, "ow-core", 1, catalog, r);
      expect(RARITY_ORDER[p1.batch.maxRarity]).toBeGreaterThanOrEqual(RARITY_ORDER.SR);
      const p2 = openPacks(p1.nextCommitted, "ow-core", 1, catalog, r);
      const p3 = openPacks(p2.nextCommitted, "ow-core", 1, catalog, r);
      expect(RARITY_ORDER[p3.batch.maxRarity]).toBeGreaterThanOrEqual(RARITY_ORDER.SSR);
    }
  });
});

describe("D2-A dual-layer Supply, D3-A 3-clue Blitz, F4 persistent Ult & D5-A Folios/Wishlist/Roster", () => {
  const catalog = createTestCatalog();

  it("D2-A: verifies 15m active tickets, 8h/24h/48h Rested Harvest exact math, 1-slot door pin & Active CDR", () => {
    const t0 = 1_700_000_000_000;
    const rng = createMulberry32(123);
    let state: CommittedState = {
      ...createInitialState(t0, rng),
      level: 2,
      dust: 200,
    };
    state.supply = {
      ...state.supply,
      stacks: 0,
      lastAccrualAt: t0,
      lastRestedAccrualAt: t0,
    };

    // 46 min offline -> 3 active tickets (3 * 15m = 45m, 1m remainder preserved)
    const accrued46 = accrueSupplyStacks(state.supply, 2, t0 + 46 * 60_000);
    expect(accrued46.stacks).toBe(3);
    expect(accrued46.lastAccrualAt).toBe(t0 + 3 * SUPPLY_RECHARGE_MS);
    expect(accrued46.restedPacks).toBe(0);

    // Starting at full active cap (4), sleeping 8h (480m) -> exact 5 rested packs!
    const fullAtT0 = {
      ...state.supply,
      stacks: 4,
      lastAccrualAt: t0,
      lastRestedAccrualAt: t0,
    };
    const after8h = accrueSupplyStacks(fullAtT0, 2, t0 + 8 * 60 * 60_000);
    expect(after8h.stacks).toBe(4);
    expect(after8h.restedPacks).toBe(5);

    // 24h offline at Lv.2 -> exact cap 16 rested packs; 48h at Lv.10 -> exact cap 32 rested packs!
    const after24h = accrueSupplyStacks(fullAtT0, 2, t0 + 24 * 60 * 60_000);
    expect(after24h.restedPacks).toBe(getSupplyRestedMaxPacks(2));
    expect(after24h.restedPacks).toBe(16);

    const fullLv10 = { ...fullAtT0, stacks: 6 };
    const after48hLv10 = accrueSupplyStacks(fullLv10, 10, t0 + 48 * 60 * 60_000);
    expect(after48hLv10.stacks).toBe(6);
    expect(after48hLv10.restedPacks).toBe(32);

    // Claim 1 Rested Harvest voucher into selectable theme pack
    const withRested: CommittedState = { ...state, supply: after8h };
    const claimedRested = claimRestedHarvestPack(withRested, "region-kr", t0 + 8 * 60 * 60_000);
    expect(claimedRested.supply.restedPacks).toBe(4);
    expect(claimedRested.inventory["region-kr"]).toBe(1);

    // Active CDR: meta source capped at -4m per cycle, blitz uncapped
    let cdrState: CommittedState = {
      ...state,
      supply: { ...state.supply, stacks: 1, lastAccrualAt: t0 },
    };
    for (let k = 0; k < 6; k++) {
      const r = applyActiveSupplyCdr(cdrState, ACTIVE_CDR_NON_BLITZ_MS, "meta", t0);
      cdrState = r.nextCommitted;
    }
    expect(cdrState.supply.nonBlitzCdrUsedInCycleMs).toBe(ACTIVE_CDR_NON_BLITZ_CYCLE_CAP_MS);
    expect(cdrState.supply.stacks).toBe(1); // 4 min < 15 min

    // 4 gold blitz CDRs (-12m) + 4m meta = 16m -> immediately grants +1 active ticket!
    const blitzCdr = applyActiveSupplyCdr(cdrState, 4 * ACTIVE_CDR_BLITZ_GOLD_MS, "blitz", t0);
    expect(blitzCdr.gainedStacks).toBe(1);
    expect(blitzCdr.nextCommitted.supply.stacks).toBe(2);

    // 1-Slot Keep-One-Door-Open Pin: preserved across shelf refresh without freezing other 5 slots!
    let shelfState: CommittedState = { ...state, supply: accrued46 };
    const pinnedPackId = shelfState.supply.shelfPackIds[4]!;
    shelfState = toggleSupplyPinSlot(shelfState, 4, t0 + 46 * 60_000);
    expect(shelfState.supply.pinnedSlotIndex).toBe(4);

    const p1 = pickSupplySlot(shelfState, 0, t0 + 46 * 60_000);
    const p2 = pickSupplySlot(p1.nextCommitted, 1, t0 + 46 * 60_000);
    const p3 = pickSupplySlot(p2.nextCommitted, 2, t0 + 46 * 60_000);
    expect(p3.dustSpent).toBe(180);

    const refreshed = refreshSupplyShelf(p3.nextCommitted, rng, t0 + 46 * 60_000);
    expect(refreshed.supply.shelfPackIds[4]).toBe(pinnedPackId); // pinned slot stayed intact!
    expect(refreshed.supply.pinnedSlotIndex).toBe(4);
    expect(refreshed.supply.pickedIndices).toHaveLength(0);
  });

  it("F4: persists Ult Draft pool (zero reroll exploit) & computes Set-Fit tags", () => {
    const rng = createMulberry32(555);
    const state0: CommittedState = {
      ...createInitialState(1_700_000_000_000, rng),
      ultCharge: 100,
      pity: { ...createInitialPityState(), srPity: 10, standardLuckStreak: 2 },
    };

    const firstOpen = openOrResumeUltDraft(state0, catalog, rng);
    expect(firstOpen.reused).toBe(false);
    expect(firstOpen.nextCommitted.pendingUltDraft).not.toBeNull();

    // Closing modal and re-opening MUST return the exact same 3 cards!
    const secondOpen = openOrResumeUltDraft(
      firstOpen.nextCommitted,
      catalog,
      createMulberry32(99999),
    );
    expect(secondOpen.reused).toBe(true);
    expect(secondOpen.session.choices.map((c) => c.id)).toEqual(
      firstOpen.session.choices.map((c) => c.id),
    );

    const tag = computeUltSetFitTag(
      firstOpen.session.choices[0],
      firstOpen.nextCommitted,
      catalog,
    );
    expect(tag.label.length).toBeGreaterThan(0);

    const claimed = claimUltDraftChoice(
      firstOpen.nextCommitted,
      firstOpen.session,
      1,
      catalog,
    );
    expect(claimed.nextCommitted.ultCharge).toBe(0);
    expect(claimed.nextCommitted.pendingUltDraft).toBeNull();
    expect(claimed.nextCommitted.pity.standardLuckStreak).toBe(2);
  });

  it("F7 / D3-A: generates zero-rarity 3-tier clue Scouting Blitz with Soft PR & indirect steady supply", () => {
    const rng = createMulberry32(777);
    expect(getBlitzTier(0)).toBe("gold");
    expect(getBlitzTier(2)).toBe("gold");
    expect(getBlitzTier(3)).toBe("master");
    expect(getBlitzTier(5)).toBe("master");
    expect(getBlitzTier(6)).toBe("free_practice");

    const goldSession = generateScoutingBlitz(catalog, rng, 1_700_000_000_000, 0);
    expect(goldSession.tier).toBe("gold");
    expect(goldSession.questions).toHaveLength(3);
    for (const q of goldSession.questions) {
      expect(q.options).toHaveLength(4);
      // F7: zero rarity fields in options!
      for (const opt of q.options) {
        expect("rarity" in opt).toBe(false);
      }
      // Tier 3 note scrubs target handle
      expect(q.clues.tier3.redactedScoutNote.toLowerCase()).not.toContain(
        q.targetHandle.toLowerCase(),
      );
    }

    // Indirect supply: 0/3 wrong in gold tier still gives steady +1 pack +20% Ult + -3m CDR!
    const allWrong = goldSession.questions.map((q) => ({
      chosenIndex: ((q.correctOptionIndex + 1) % 4) as 0 | 1 | 2 | 3,
      revealedTier: 3 as const,
    }));
    const wrongReward = scoreScoutingBlitz(goldSession, allWrong);
    expect(wrongReward.corePacksEarned).toBe(1);
    expect(wrongReward.ultChargeEarned).toBe(20);
    expect(wrongReward.supplyCdrMs).toBe(ACTIVE_CDR_BLITZ_GOLD_MS);
    expect(wrongReward.honorGrade).toBe("bronze");

    // 3/3 tier-1 snipes grant gold grade + symbolic competency dust (3*15 + 30 = 75)
    const allSnipes = goldSession.questions.map((q) => ({
      chosenIndex: q.correctOptionIndex,
      revealedTier: 1 as const,
    }));
    const perfectReward = scoreScoutingBlitz(goldSession, allSnipes);
    expect(perfectReward.honorGrade).toBe("gold");
    expect(perfectReward.firstClueSnipes).toBe(3);
    expect(perfectReward.dustEarned).toBe(75);

    // Master tier -> 4 questions & -2m CDR; Free Practice -> 0 full packs + 40 dust
    const masterSession = generateScoutingBlitz(catalog, rng, 1_700_000_000_000, 3);
    expect(masterSession.questions).toHaveLength(4);
    expect(scoreScoutingBlitz(masterSession, []).supplyCdrMs).toBe(ACTIVE_CDR_BLITZ_MASTER_MS);

    const freeSession = generateScoutingBlitz(catalog, rng, 1_700_000_000_000, 6);
    const freeReward = scoreScoutingBlitz(freeSession, []);
    expect(freeReward.corePacksEarned).toBe(0);
    expect(freeReward.dustEarned).toBe(40);
    expect(freeReward.ultChargeEarned).toBe(10);

    // Applying gold reward applies packs, dust, ult and supply CDR
    const t0 = 1_700_000_000_000;
    const baseState: CommittedState = {
      ...createInitialState(t0, rng),
      supply: { ...createInitialState(t0, rng).supply, stacks: 1, lastAccrualAt: t0 },
    };
    const afterBlitz = applyScoutingBlitzReward(baseState, perfectReward, t0);
    expect(afterBlitz.totalBlitzPlayed).toBe(1);
    expect(afterBlitz.inventory["ow-core"]).toBe(7);
    expect(afterBlitz.supply.lastAccrualAt).toBe(t0 - ACTIVE_CDR_BLITZ_GOLD_MS);
  });

  it("D5-A: unlocks 5v5 at pack #2, runs Micro-Folios (0 currency + wax seal), Wishlist (max 3), Imprints & Coach Brief", () => {
    expect(getUnlockedFeatures(1, 1).dreamRoster).toBe(false);
    expect(getUnlockedFeatures(1, 2).dreamRoster).toBe(true); // Pack #2 early unlock!
    expect(getSupplyMaxStacks(9)).toBe(4);
    expect(getSupplyMaxStacks(10)).toBe(6);
    expect(DUPLICATE_DUST.UR).toBe(500);
    expect(computeCardDuplicateDust("SSR", 10)).toBe(288);
    expect(applyXpAndLevelUp(1, 0, 5000).level).toBeGreaterThanOrEqual(10);

    const t0 = 1_700_000_000_000;
    const c0 = catalog.cards[0]!;
    const c1 = catalog.cards[1]!;
    const c2 = catalog.cards[2]!;
    const c3 = catalog.cards[3]!;
    const folio: MicroFolio = {
      id: "test-folio",
      title: "测试王朝画册",
      subtitle: "三卡验证",
      kind: "all_same",
      accentColor: "#B84400",
      cardIds: [c0.id, c1.id, c2.id],
      slotLabels: ["一", "二", "三"],
      curatorEssay: "一段用于验证火漆盖章与零货币奖励的测试赛史长评。",
    };

    // 2/3 -> tipping point!
    const pTip = evaluateMicroFolio(folio, { [c0.id]: 1, [c1.id]: 1 }, {});
    expect(pTip.isTippingPoint).toBe(true);
    expect(pTip.isComplete).toBe(false);

    // 3/3 -> sealable with 0 currency reward + -1 min CDR
    let st: CommittedState = {
      ...createInitialState(t0),
      collection: { [c0.id]: 1, [c1.id]: 1, [c2.id]: 1 },
      supply: { ...createInitialState(t0).supply, stacks: 1, lastAccrualAt: t0 },
    };
    const ranked = rankMicroFolios([folio], st.collection, st.sealedFolioIds);
    expect(ranked[0]!.isComplete).toBe(true);

    const sealed = sealCompletedFolio(st, folio, t0);
    expect(sealed.nextCommitted.sealedFolioIds[folio.id]).toBe(t0);
    expect(sealed.nextCommitted.dust).toBe(st.dust); // ZERO currency reward!
    expect(sealed.appliedMs).toBe(ACTIVE_CDR_NON_BLITZ_MS);

    // Wishlist max 3 + best pack recommendation + supply shelf semantic hint
    st = toggleWishlistCard(sealed.nextCommitted, c0.id, catalog, t0);
    st = toggleWishlistCard(st, c1.id, catalog, t0);
    st = toggleWishlistCard(st, c2.id, catalog, t0);
    st = toggleWishlistCard(st, c3.id, catalog, t0);
    expect(st.wishlistCardIds).toHaveLength(3);
    expect(st.wishlistCardIds).toEqual([c1.id, c2.id, c3.id]);
    expect(recommendBestPackForCard(c3.id, catalog)).not.toBeNull();

    const hint = computeSupplyShelfHint("ow-core", st, catalog, [folio]);
    expect(hint.text.length).toBeGreaterThan(0);

    // Personal imprint stamp + first lore read CDR
    st = stampCardImprint(st, c0.id, "爷青回", t0);
    expect(st.cardImprints[c0.id]).toBe("爷青回");
    const lore1 = markCardLoreRead(st, c0.id, t0);
    expect(lore1.appliedMs).toBe(ACTIVE_CDR_NON_BLITZ_MS);
    const lore2 = markCardLoreRead(lore1.nextCommitted, c0.id, t0);
    expect(lore2.appliedMs).toBe(0); // deduplicated!

    // Craft recipes & theme vouchers remain intact
    const rng = createMulberry32(77);
    const craftState: CommittedState = {
      ...createInitialState(t0, rng),
      level: 5,
      dust: 2000,
      prisms: 2,
      themePackVouchers: 1,
    };
    expect(executeCraftRecipe(craftState, "craft-core-pack", catalog, { rng }).grantedPackId).toBe("ow-core");
    expect(redeemThemePackVoucher(craftState, "role-support").inventory["role-support"]).toBe(1);

    // Dream Roster & Nostalgia Coach Brief
    const krUrs = catalog.cards.filter((c) => c.region === "KR" && c.rarity === "UR");
    const t1 = krUrs.find((c) => c.eligibleRoles.includes("TANK"))!;
    const d1 = krUrs.find((c) => c.playerId !== t1.playerId && c.eligibleRoles.includes("DAMAGE"))!;
    const d2 = krUrs.find((c) => c.playerId !== t1.playerId && c.playerId !== d1.playerId && c.eligibleRoles.includes("DAMAGE"))!;
    const s1 = catalog.cards.find((c) => c.region === "KR" && c.subRole === "Main Support" && ![t1.playerId, d1.playerId, d2.playerId].includes(c.playerId))!;
    const s2 = catalog.cards.find((c) => c.region === "KR" && c.subRole === "Flex Support" && ![t1.playerId, d1.playerId, d2.playerId, s1.playerId].includes(c.playerId))!;
    const validRoster: DreamRosterState = {
      format: "5v5",
      rosterName: "KR Dynasty",
      slots: { T1: t1.id, T2: null, D1: d1.id, D2: d2.id, S1: s1.id, S2: s2.id },
    };
    const val = validateDreamRoster(
      validRoster,
      { [t1.id]: 1, [d1.id]: 1, [d2.id]: 1, [s1.id]: 1, [s2.id]: 1 },
      catalog,
    );
    expect(val.valid && val.isComplete).toBe(true);
    const brief = generateNostalgiaCoachBrief(validRoster, val, catalog);
    expect(brief.headline.length).toBeGreaterThan(4);
    expect(brief.commentary.length).toBeGreaterThan(10);

    // Honest trophies still intact
    const trophyRes = evaluateTrophies(
      {
        ...createInitialState(t0),
        totalPacksOpened: 10,
        pity: { ...createInitialPityState(), maxStandardNoSrStreak: 24, maxStandardLuckStreak: 3 },
      },
      catalog,
      ["pack_open"],
      { cardsDrawn: 15, ssrPlusInBatch: 2 },
      t0,
    );
    expect(trophyRes.newlyUnlocked).toContain("unlucky_24");
    expect(trophyRes.newlyUnlocked).toContain("double_gold_batch");
  });

  it("supports i18n structured params across Blitz redaction, Supply hints, Ult tags, Roster reactions & Coach Brief", () => {
    const rng = createMulberry32(888);
    const sampleCard = catalog.cards[0]!;
    const cardWithNote = {
      ...sampleCard,
      handle: "Proper",
      realName: "Kim Dong-hyun",
      scoutNote: "Proper (Kim Dong-hyun) dominated OWL 2022.",
    };
    const redactedEn = buildRedactedScoutNote(cardWithNote, {
      redactionToken: "[REDACTED]",
    });
    expect(redactedEn).toBe("[REDACTED] ([REDACTED]) dominated OWL 2022.");

    const cardNoNote = { ...cardWithNote, scoutNote: undefined };
    const redactedFallback = buildRedactedScoutNote(cardNoNote, {
      redactionToken: "[OCULTO]",
      fallbackScoutNote: "Proper destaca en OWCS.",
    });
    expect(redactedFallback).toBe("[OCULTO] destaca en OWCS.");

    const blitzEs = generateScoutingBlitz(catalog, rng, 1_700_000_000_000, 0, {
      redactionToken: "[OCULTO]",
      fallbackScoutNote: (c) => `${c.handle} · perfil competitivo ${c.era}.`,
    });
    expect(blitzEs.questions).toHaveLength(3);
    for (const q of blitzEs.questions) {
      expect(q.clues.tier3.redactedScoutNote.toLowerCase()).not.toContain(
        q.targetHandle.toLowerCase(),
      );
    }

    const t0 = 1_700_000_000_000;
    const baseState = createInitialState(t0, rng);
    const hint = computeSupplyShelfHint("ow-core", baseState, catalog, []);
    expect(hint.kind).toBe("unowned_rate");
    expect(hint.params?.poolSize).toBeGreaterThan(0);

    const ultTag = computeUltSetFitTag(sampleCard, baseState, catalog, []);
    expect(ultTag.params).toBeDefined();

    const krUrs = catalog.cards.filter((c) => c.region === "KR" && c.rarity === "UR");
    const t1 = krUrs.find((c) => c.eligibleRoles.includes("TANK"))!;
    const d1 = krUrs.find((c) => c.playerId !== t1.playerId && c.eligibleRoles.includes("DAMAGE"))!;
    const d2 = krUrs.find((c) => c.playerId !== t1.playerId && c.playerId !== d1.playerId && c.eligibleRoles.includes("DAMAGE"))!;
    const s1 = catalog.cards.find((c) => c.region === "KR" && c.subRole === "Main Support" && ![t1.playerId, d1.playerId, d2.playerId].includes(c.playerId))!;
    const s2 = catalog.cards.find((c) => c.region === "KR" && c.subRole === "Flex Support" && ![t1.playerId, d1.playerId, d2.playerId, s1.playerId].includes(c.playerId))!;
    const roster: DreamRosterState = {
      format: "5v5",
      rosterName: "My Dream 5v5",
      slots: { T1: t1.id, T2: null, D1: d1.id, D2: d2.id, S1: s1.id, S2: s2.id },
    };
    const val = validateDreamRoster(
      roster,
      { [t1.id]: 1, [d1.id]: 1, [d2.id]: 1, [s1.id]: 1, [s2.id]: 1 },
      catalog,
    );
    expect(val.activeReactions.length).toBeGreaterThan(0);
    for (const rx of val.activeReactions) {
      expect(rx.params).toBeDefined();
    }
    const brief = generateNostalgiaCoachBrief(roster, val, catalog);
    expect(brief.params?.isEmpty).toBe(false);
    expect(brief.params?.filledCount).toBe(5);
    expect(brief.params?.anchorHandle).toBeTruthy();

    const emptyBrief = generateNostalgiaCoachBrief(
      { format: "5v5", rosterName: "Empty", slots: { T1: null, T2: null, D1: null, D2: null, S1: null, S2: null } },
      validateDreamRoster(
        { format: "5v5", rosterName: "Empty", slots: { T1: null, T2: null, D1: null, D2: null, S1: null, S2: null } },
        {},
        catalog,
      ),
      catalog,
    );
    expect(emptyBrief.params?.isEmpty).toBe(true);
  });

  it("buckets CN/TW/HK/MO under unified national:CN chemistry and never emits national:TW/HK/MO", () => {
    const rawCatalog = JSON.parse(
      readFileSync(
        resolve(import.meta.dirname, "../../../apps/web/public/data/catalog-v1.json"),
        "utf8",
      ),
    ) as ColumnarCatalogV1;
    const decodedReal = decodeColumnarCatalog(rawCatalog);
    const realCatalog = buildCatalogIndex(decodedReal.cards, decodedReal.synergies);

    // Real catalog 6v6 scenario: 4 TW cards (KMoMo, ATing, Baconjack, Zonda)
    const tw4Roster: DreamRosterState = {
      format: "6v6",
      rosterName: "TW4 Compliance Check",
      slots: {
        T1: "kmomo@career-apex",
        T2: "ating@career-owl",
        D1: "baconjack@career-apex",
        D2: "zonda@career-apex",
        S1: null,
        S2: null,
      },
    };
    const tw4Val = validateDreamRoster(
      tw4Roster,
      {
        "kmomo@career-apex": 1,
        "ating@career-owl": 1,
        "baconjack@career-apex": 1,
        "zonda@career-apex": 1,
      },
      realCatalog,
    );
    expect(tw4Val.valid).toBe(true);
    const tw4Codes = tw4Val.activeReactions.map((r) => r.code);
    expect(tw4Codes).toContain("national:CN");
    expect(tw4Codes).not.toContain("national:TW");
    expect(tw4Codes).not.toContain("national:HK");
    expect(tw4Codes).not.toContain("national:MO");

    // Mixed CN + TW + HK + MO (4 cards total) must also unify into national:CN
    const baseCards = realCatalog.cards.slice(0, 4);
    const syntheticCatalog = buildCatalogIndex([
      { ...baseCards[0]!, id: "cn-t1", playerId: "p-cn", country: "CN", primaryRole: "TANK", eligibleRoles: ["TANK"] },
      { ...baseCards[1]!, id: "tw-d1", playerId: "p-tw", country: "TW", primaryRole: "DAMAGE", eligibleRoles: ["DAMAGE"] },
      { ...baseCards[2]!, id: "hk-d2", playerId: "p-hk", country: "HK", primaryRole: "DAMAGE", eligibleRoles: ["DAMAGE"] },
      { ...baseCards[3]!, id: "mo-s1", playerId: "p-mo", country: "MO", primaryRole: "SUPPORT", eligibleRoles: ["SUPPORT"] },
    ]);
    const mixedVal = validateDreamRoster(
      {
        format: "5v5",
        rosterName: "Greater China Mix",
        slots: { T1: "cn-t1", T2: null, D1: "tw-d1", D2: "hk-d2", S1: "mo-s1", S2: null },
      },
      { "cn-t1": 1, "tw-d1": 1, "hk-d2": 1, "mo-s1": 1 },
      syntheticCatalog,
    );
    expect(mixedVal.activeReactions.map((r) => r.code)).toContain("national:CN");
    expect(mixedVal.activeReactions.some((r) => /^national:(TW|HK|MO)$/.test(r.code))).toBe(false);
  });
});
