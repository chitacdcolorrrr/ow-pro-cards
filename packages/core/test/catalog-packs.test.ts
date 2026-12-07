import { describe, expect, it } from "vitest";
import {
  DEFAULT_PACK_DEFINITIONS,
  buildCatalogIndex,
  computeUrPoolPolicy,
  decodeColumnarCatalog,
  encodeColumnarCatalog,
  filterCards,
  matchesRole,
  resolveEffectiveOdds,
  type ColumnarCatalogV1,
  type PackDefinition,
  type Rarity,
} from "../src/index.js";
import { createTestCatalog } from "./fixtures.js";

describe("catalog columnar codec & SSOT filtering", () => {
  const catalog = createTestCatalog();

  it("round-trips full catalog via ColumnarCatalogV1 preserving all fields and synergies", () => {
    const wire = encodeColumnarCatalog(catalog.cards, {
      synergies: catalog.synergies,
      includeDetails: true,
    });

    expect(wire.schemaVersion).toBe(1);
    expect(wire.license).toBe("CC BY-SA 3.0");
    expect(wire.cols.length).toBe(23);
    expect(wire.rows.length).toBe(catalog.cards.length);

    // Confirm #38 ratingSource encoding: 0 = algorithmic, 1 = curated
    const rsColIdx = wire.cols.indexOf("ratingSource");
    const firstCuratedIdx = catalog.cards.findIndex(
      (c) => c.ratingSource === "curated",
    );
    const firstAlgoIdx = catalog.cards.findIndex(
      (c) => c.ratingSource === "algorithmic",
    );
    expect(wire.rows[firstAlgoIdx]![rsColIdx]).toBe(0);
    expect(wire.rows[firstCuratedIdx]![rsColIdx]).toBe(1);

    const decoded = decodeColumnarCatalog(wire);
    expect(decoded.cards).toEqual(catalog.cards);
    expect(decoded.synergies).toEqual(catalog.synergies);
  });

  it("decodes compact 20-col wire format without details and tolerates string enum values", () => {
    const wire = encodeColumnarCatalog(catalog.cards.slice(0, 5), {
      includeDetails: false,
    });
    expect(wire.cols.length).toBe(20);

    // Replace numeric enums in row 0 with string equivalents
    const r0 = wire.rows[0]!.slice();
    r0[wire.cols.indexOf("region")] = catalog.cards[0]!.region;
    r0[wire.cols.indexOf("era")] = catalog.cards[0]!.era;
    r0[wire.cols.indexOf("ratingSource")] = catalog.cards[0]!.ratingSource;
    const mixedWire: ColumnarCatalogV1 = { ...wire, rows: [r0, ...wire.rows.slice(1)] };

    const decoded = decodeColumnarCatalog(mixedWire);
    expect(decoded.cards.length).toBe(5);
    expect(decoded.cards[0]!.id).toBe(catalog.cards[0]!.id);
    expect(decoded.cards[0]!.ratingSource).toBe(catalog.cards[0]!.ratingSource);
    expect(decoded.cards[0]!.scoutNote).toBeUndefined();
  });

  it("enforces matchesRole SSOT so FLEX players match all their eligibleRoles", () => {
    const flexCards = catalog.cards.filter((c) => c.primaryRole === "FLEX");
    expect(flexCards.length).toBeGreaterThan(0);

    for (const card of flexCards) {
      for (const role of card.eligibleRoles) {
        expect(matchesRole(card, role)).toBe(true);
        const filtered = filterCards([card], { role });
        expect(filtered).toHaveLength(1);
      }
      const excludedRoles = (["TANK", "DAMAGE", "SUPPORT"] as const).filter(
        (r) => !card.eligibleRoles.includes(r),
      );
      for (const role of excludedRoles) {
        expect(matchesRole(card, role)).toBe(false);
        expect(filterCards([card], { role })).toHaveLength(0);
      }
    }
  });

  it("computes three-tier urPoolPolicy accurately", () => {
    expect(computeUrPoolPolicy(0)).toBe("cap_ssr");
    expect(computeUrPoolPolicy(2)).toBe("cap_ssr");
    expect(computeUrPoolPolicy(3)).toBe("fifty_fifty_standard");
    expect(computeUrPoolPolicy(7)).toBe("fifty_fifty_standard");
    expect(computeUrPoolPolicy(8)).toBe("full");
    expect(computeUrPoolPolicy(34)).toBe("full");
  });
});

describe("packs & zero-ghost-rarity dynamic normalization", () => {
  const catalog = createTestCatalog();

  it("resolves all 10 Phase 1 packs with exact urPoolPolicy and probabilities summing to 1", () => {
    expect(DEFAULT_PACK_DEFINITIONS.length).toBe(10);

    const kr = resolveEffectiveOdds("region-kr", catalog);
    const na = resolveEffectiveOdds("region-na", catalog);
    const emea = resolveEffectiveOdds("region-emea", catalog);
    const cn = resolveEffectiveOdds("region-cn", catalog);
    const apac = resolveEffectiveOdds("region-apac", catalog);

    expect(kr.urPoolPolicy).toBe("full");
    expect(na.urPoolPolicy).toBe("full");
    expect(emea.urPoolPolicy).toBe("fifty_fifty_standard");
    expect(cn.urPoolPolicy).toBe("fifty_fifty_standard");
    expect(apac.urPoolPolicy).toBe("cap_ssr");

    // cap_ssr MUST freeze urPity and reallocate UR weight directly to SSR
    expect(apac.pityEligible.ur).toBe(false);
    expect(apac.effectiveRates.UR).toBe(0);
    expect(apac.slotProbabilities[0].UR).toBe(0);
    expect(apac.slotProbabilities[1].UR).toBe(0);
    expect(apac.slotProbabilities[2].UR).toBe(0);
    expect(apac.slotProbabilities[0].SSR).toBeCloseTo(0.0315 + 0.0035, 10);

    for (const packDef of DEFAULT_PACK_DEFINITIONS) {
      const odds = resolveEffectiveOdds(packDef, catalog);
      for (const slotProbs of odds.slotProbabilities) {
        const sum =
          slotProbs.N +
          slotProbs.R +
          slotProbs.SR +
          slotProbs.SSR +
          slotProbs.UR;
        expect(sum).toBeCloseTo(1, 10);
      }
      const avgSum =
        odds.effectiveRates.N +
        odds.effectiveRates.R +
        odds.effectiveRates.SR +
        odds.effectiveRates.SSR +
        odds.effectiveRates.UR;
      expect(avgSum).toBeCloseTo(1, 10);
    }
  });

  it("boosts slot 3 SR+ odds on standard packs and guarantees SR+ on ow-elite slot 3", () => {
    const core = resolveEffectiveOdds("ow-core", catalog);
    const slot0SrPlus =
      core.slotProbabilities[0].SR +
      core.slotProbabilities[0].SSR +
      core.slotProbabilities[0].UR;
    const slot2SrPlus =
      core.slotProbabilities[2].SR +
      core.slotProbabilities[2].SSR +
      core.slotProbabilities[2].UR;
    expect(slot0SrPlus).toBeCloseTo(0.14, 10);
    expect(slot2SrPlus).toBeGreaterThan(slot0SrPlus);

    const elite = resolveEffectiveOdds("ow-elite", catalog);
    expect(elite.poolTier).toBe("elevated");
    expect(elite.slotProbabilities[2].N).toBe(0);
    expect(elite.slotProbabilities[2].R).toBe(0);
    expect(elite.perPackAtLeast.SR).toBeCloseTo(1, 10);
  });

  it("enforces zero ghost rarities when a filtered pool completely lacks a rarity bucket", () => {
    const sparseCards = catalog.cards.filter(
      (c) => c.rarity !== "UR" && c.rarity !== "SR",
    );
    const sparseCatalog = buildCatalogIndex(sparseCards);
    const customPack: PackDefinition = {
      ...DEFAULT_PACK_DEFINITIONS[0]!,
      id: "sparse-test",
    };
    const odds = resolveEffectiveOdds(customPack, sparseCatalog, [customPack]);

    const missing: Rarity[] = ["SR", "UR"];
    for (const r of missing) {
      expect(odds.countsByRarity[r]).toBe(0);
      expect(odds.effectiveRates[r]).toBe(0);
      expect(odds.slotProbabilities[0][r]).toBe(0);
      expect(odds.slotProbabilities[1][r]).toBe(0);
      expect(odds.slotProbabilities[2][r]).toBe(0);
    }
    expect(odds.pityEligible.ur).toBe(false);
    expect(
      odds.effectiveRates.N + odds.effectiveRates.R + odds.effectiveRates.SSR,
    ).toBeCloseTo(1, 10);
  });
});
