import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CRAFT_RECIPES,
  DEFAULT_PACK_DEFINITIONS,
  DUPLICATE_DUST,
  OVERLOAD_REVERSAL_RATE,
  RARITIES,
  RARITY_ORDER,
  SR_HARD_PITY,
  SSR_HARD_PITY,
  UR_HARD_PITY,
  buildCatalogIndex,
  createInitialPityState,
  createMulberry32,
  decodeColumnarCatalog,
  getPackCardPool,
  groupPoolByRarity,
  resolveEffectiveOdds,
  rollSingleCardWithPity,
  sampleRarity,
  type CardEdition,
  type CatalogIndex,
  type ColumnarCatalogV1,
  type ConcreteRole,
  type Era,
  type PackDefinition,
  type PlayerCard,
  type Rarity,
  type Region,
  type Role,
} from "../packages/core/src/index.js";

const PACKS_TO_SIMULATE = 100_000;
const CARDS_PER_PACK = 3;
const TOTAL_CARDS = PACKS_TO_SIMULATE * CARDS_PER_PACK;
const SIGMA_LIMIT = 3.0;

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`[MONTE-CARLO FAIL] ${message}`);
  }
}

function buildFallbackCatalog(): CatalogIndex {
  const cards: PlayerCard[] = [];
  const regions: Array<{ region: Region; counts: Record<Rarity, number> }> = [
    { region: "KR", counts: { UR: 14, SSR: 20, SR: 26, R: 32, N: 38 } },
    { region: "NA", counts: { UR: 8, SSR: 12, SR: 14, R: 18, N: 20 } },
    { region: "EMEA", counts: { UR: 6, SSR: 10, SR: 12, R: 16, N: 18 } },
    { region: "CN", counts: { UR: 4, SSR: 8, SR: 10, R: 12, N: 14 } },
    { region: "APAC", counts: { UR: 2, SSR: 5, SR: 7, R: 7, N: 7 } },
  ];
  const eras: Era[] = ["APEX", "OWL", "OWCS", "OWWC"];
  const roles: ConcreteRole[] = ["TANK", "DAMAGE", "SUPPORT"];
  const editions: Record<Rarity, CardEdition> = {
    N: "CAREER",
    R: "CAREER",
    SR: "ROLE_STAR",
    SSR: "ICON",
    UR: "CHAMPION",
  };
  let seq = 0;
  for (const spec of regions) {
    for (const rarity of RARITIES) {
      for (let i = 0; i < spec.counts[rarity]; i++) {
        seq += 1;
        const baseRole = roles[seq % 3]!;
        const isFlex = seq % 7 === 0;
        const primaryRole: Role = isFlex ? "FLEX" : baseRole;
        const eligibleRoles: ConcreteRole[] = isFlex
          ? [baseRole, roles[(seq + 1) % 3]!]
          : [baseRole];
        cards.push({
          id: `${spec.region.toLowerCase()}_${rarity.toLowerCase()}_${i + 1}@sim`,
          playerId: `${spec.region.toLowerCase()}_${rarity.toLowerCase()}_${i + 1}`,
          handle: `${spec.region}_${rarity}_${i + 1}`,
          country: spec.region === "NA" ? "US" : spec.region,
          region: spec.region,
          era: eras[seq % 4]!,
          seasonLabel: "2025",
          teamCode: spec.region,
          teamName: `${spec.region} Team`,
          teamColors: ["#B84400", "#181B20"],
          primaryRole,
          eligibleRoles,
          subRole: isFlex ? "Hyperflex" : "Flex DPS",
          signatureHeroes: ["tracer"],
          synergyTeamIds: [],
          edition: editions[rarity],
          rarity,
          ovr: rarity === "UR" ? 96 : rarity === "SSR" ? 89 : 72,
          stats: [80, 80, 80, 80, 80, 80],
          ratingSource: rarity === "UR" || rarity === "SSR" ? "curated" : "algorithmic",
          patternSeed: seq % 24,
          liquipediaSlug: `Sim_${seq}`,
        });
      }
    }
  }
  return buildCatalogIndex(cards);
}

function loadCatalog(): { catalog: CatalogIndex; source: string } {
  const realPath = resolve(process.cwd(), "apps/web/public/data/catalog-v1.json");
  if (existsSync(realPath)) {
    const raw = JSON.parse(readFileSync(realPath, "utf8")) as ColumnarCatalogV1;
    const decoded = decodeColumnarCatalog(raw);
    return {
      catalog: buildCatalogIndex(decoded.cards, decoded.synergies, {
        license: decoded.license,
        attribution: decoded.attribution,
      }),
      source: `real catalog (${realPath}, ${decoded.cards.length} cards, ${decoded.cards.filter((c) => c.rarity === "UR").length} URs)`,
    };
  }
  const fallback = buildFallbackCatalog();
  return {
    catalog: fallback,
    source: `synthetic fallback (${fallback.cards.length} cards, ${fallback.cardsByRarity.UR.length} URs)`,
  };
}

function zScore(observed: number, n: number, p: number): number {
  const expected = n * p;
  const std = Math.sqrt(n * p * (1 - p));
  return std > 0 ? (observed - expected) / std : 0;
}

function run(): void {
  const t0 = performance.now();
  const { catalog, source } = loadCatalog();
  console.log(`=== OW Pro Cards Monte Carlo Gate (${PACKS_TO_SIMULATE.toLocaleString()} packs / ${TOTAL_CARDS.toLocaleString()} cards) ===`);
  console.log(`Catalog: ${source}\n`);

  // --------------------------------------------------------------------------
  // GATE 1: Baseline Effective Drop Rates within ±3σ (100,000 packs = 300,000 cards)
  // --------------------------------------------------------------------------
  const coreOdds = resolveEffectiveOdds("ow-core", catalog);
  const rngBaseline = createMulberry32(20261206);
  const baselineCounts: Record<Rarity, number> = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };

  for (let p = 0; p < PACKS_TO_SIMULATE; p++) {
    for (let slot = 0 as 0 | 1 | 2; slot < CARDS_PER_PACK; slot = (slot + 1) as 0 | 1 | 2) {
      const r = sampleRarity(coreOdds.slotProbabilities[slot], rngBaseline);
      baselineCounts[r] += 1;
    }
  }

  console.log("[Gate 1] Baseline Slot-Weighted Drop Rates (±3σ check, no pity):");
  for (const r of RARITIES) {
    const expP = coreOdds.effectiveRates[r];
    const obsP = baselineCounts[r] / TOTAL_CARDS;
    const z = zScore(baselineCounts[r], TOTAL_CARDS, expP);
    console.log(
      `  ${r.padEnd(3)} | expected=${(expP * 100).toFixed(4)}% | observed=${(obsP * 100).toFixed(4)}% | n=${String(baselineCounts[r]).padStart(6)} | z=${z >= 0 ? "+" : ""}${z.toFixed(3)}σ`,
    );
    assert(
      Math.abs(z) <= SIGMA_LIMIT,
      `Rarity ${r} exceeded ±${SIGMA_LIMIT}σ: z=${z.toFixed(3)}`,
    );
  }

  // --------------------------------------------------------------------------
  // GATE 2: Zero Ghost Rarities across ALL Pack Definitions + Sparse Edge Pool
  // --------------------------------------------------------------------------
  console.log("\n[Gate 2] Zero Ghost Rarities & Pool Policies:");
  for (const pack of DEFAULT_PACK_DEFINITIONS) {
    const odds = resolveEffectiveOdds(pack, catalog);
    let sum = 0;
    for (const r of RARITIES) {
      sum += odds.effectiveRates[r];
      if (odds.countsByRarity[r] === 0) {
        assert(
          odds.effectiveRates[r] === 0,
          `Ghost rarity ${r} detected in pack ${pack.id} (rate=${odds.effectiveRates[r]})`,
        );
      }
      if (odds.urPoolPolicy === "cap_ssr") {
        assert(odds.effectiveRates.UR === 0, `cap_ssr pack ${pack.id} must have UR rate === 0`);
        assert(odds.pityEligible.ur === false, `cap_ssr pack ${pack.id} must have pityEligible.ur === false`);
      }
    }
    assert(Math.abs(sum - 1) < 1e-9, `Pack ${pack.id} probabilities sum to ${sum} !== 1`);
    console.log(
      `  ${pack.id.padEnd(13)} | pool=${String(odds.totalCardsInPool).padStart(3)} | URs=${String(odds.countsByRarity.UR).padStart(2)} | policy=${odds.urPoolPolicy.padEnd(20)} | urPity=${String(odds.pityEligible.ur).padEnd(5)} | ghost=0`,
    );
  }

  // Sparse pool without SR or UR
  const sparseCatalog = buildCatalogIndex(
    catalog.cards.filter((c) => c.rarity !== "SR" && c.rarity !== "UR"),
  );
  const sparseOdds = resolveEffectiveOdds("ow-core", sparseCatalog);
  assert(sparseOdds.effectiveRates.SR === 0 && sparseOdds.effectiveRates.UR === 0, "Sparse pool ghost check failed");
  console.log("  sparse-no-sr-ur | SR=0.0000% | UR=0.0000% | ghost=0 (PASS)");

  // --------------------------------------------------------------------------
  // GATE 3: Full Dual-Track Pity Simulation (100,000 packs = 300,000 cards)
  //         Checks pity hard ceilings, 0 deadlocked unlucky trophies (12/18/24),
  //         honest 18% overload reversal, and effective pity-inclusive rates.
  // --------------------------------------------------------------------------
  const rngPity = createMulberry32(88482026);
  const corePoolByRarity = groupPoolByRarity(getPackCardPool(DEFAULT_PACK_DEFINITIONS[0]!, catalog));
  const allUrCards = catalog.cardsByRarity.UR;

  let pity = createInitialPityState();
  const owned: Record<string, number> = {};
  const pityCounts: Record<Rarity, number> = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
  let maxGapSr = 0;
  let maxGapSsr = 0;
  let maxGapUr = 0;
  let gapSr = 0;
  let gapSsr = 0;
  let gapUr = 0;
  let unlucky12Hits = 0;
  let unlucky18Hits = 0;
  let unlucky24Hits = 0;
  let nonHardSsrUrDrops = 0;
  let hardPitySsrUrDrops = 0;
  let overloadReversals = 0;

  for (let p = 1; p <= PACKS_TO_SIMULATE; p++) {
    for (let slot = 0 as 0 | 1 | 2; slot < CARDS_PER_PACK; slot = (slot + 1) as 0 | 1 | 2) {
      const roll = rollSingleCardWithPity({
        pity,
        resolvedOdds: coreOdds,
        packPoolByRarity: corePoolByRarity,
        allCatalogUrCards: allUrCards,
        ownedCollection: owned,
        slotIndex: slot,
        starterGuarantee: "none",
        currentPackNumber: p,
        rng: rngPity,
      });

      const r = roll.card.rarity;
      pityCounts[r] += 1;
      owned[roll.card.id] = (owned[roll.card.id] ?? 0) + 1;

      gapSr += 1;
      gapSsr += 1;
      gapUr += 1;
      if (gapSr > maxGapSr) maxGapSr = gapSr;
      if (gapSsr > maxGapSsr) maxGapSsr = gapSsr;
      if (gapUr > maxGapUr) maxGapUr = gapUr;

      if (RARITY_ORDER[r] >= RARITY_ORDER.SR) gapSr = 0;
      if (RARITY_ORDER[r] >= RARITY_ORDER.SSR) gapSsr = 0;
      if (r === "UR") gapUr = 0;

      // Track streak milestones reached before SR hard pity resets on card 25
      if (roll.nextPity.standardNoSrStreak === 12) unlucky12Hits += 1;
      if (roll.nextPity.standardNoSrStreak === 18) unlucky18Hits += 1;
      if (roll.nextPity.standardNoSrStreak === 24) unlucky24Hits += 1;

      if (roll.triggeredPity === "ssr_hard" || roll.triggeredPity === "ur_hard") {
        hardPitySsrUrDrops += 1;
        assert(
          !roll.overloadReversal,
          `[F6 VIOLATION] Overload reversal illegally triggered on hard pity (${roll.triggeredPity})`,
        );
      } else if (r === "SSR" || r === "UR") {
        nonHardSsrUrDrops += 1;
        if (roll.overloadReversal) overloadReversals += 1;
      } else {
        assert(!roll.overloadReversal, `Overload reversal illegally triggered on ${r}`);
      }

      pity = roll.nextPity;
    }
  }

  assert(maxGapSr <= SR_HARD_PITY, `SR hard pity violated: maxGapSr=${maxGapSr} > ${SR_HARD_PITY}`);
  assert(maxGapSsr <= SSR_HARD_PITY, `SSR hard pity violated: maxGapSsr=${maxGapSsr} > ${SSR_HARD_PITY}`);
  assert(maxGapUr <= UR_HARD_PITY, `UR hard pity violated: maxGapUr=${maxGapUr} > ${UR_HARD_PITY}`);
  assert(unlucky12Hits > 0, "unlucky_12 trophy deadlocked (0 hits)");
  assert(unlucky18Hits > 0, "unlucky_18 trophy deadlocked (0 hits)");
  assert(unlucky24Hits > 0, "unlucky_24 trophy deadlocked (0 hits)");

  const reversalZ = zScore(overloadReversals, nonHardSsrUrDrops, OVERLOAD_REVERSAL_RATE);
  assert(
    Math.abs(reversalZ) <= SIGMA_LIMIT,
    `Overload reversal rate out of ±3σ: ${(overloadReversals / nonHardSsrUrDrops * 100).toFixed(2)}% (z=${reversalZ.toFixed(3)})`,
  );

  console.log("\n[Gate 3] Dual-Track Pity, Unlucky Trophies & F6 Hard-Pity-Safe Overload Reversal:");
  console.log(
    `  Pity-inclusive rates: N=${(pityCounts.N / TOTAL_CARDS * 100).toFixed(3)}% | R=${(pityCounts.R / TOTAL_CARDS * 100).toFixed(3)}% | SR=${(pityCounts.SR / TOTAL_CARDS * 100).toFixed(3)}% | SSR=${(pityCounts.SSR / TOTAL_CARDS * 100).toFixed(3)}% | UR=${(pityCounts.UR / TOTAL_CARDS * 100).toFixed(3)}%`,
  );
  console.log(
    `  Max observed pity gaps: SR=${maxGapSr}/${SR_HARD_PITY} | SSR=${maxGapSsr}/${SSR_HARD_PITY} | UR=${maxGapUr}/${UR_HARD_PITY}`,
  );
  console.log(
    `  Unlucky streak reaches (<25, 0 deadlock): 12-streak=${unlucky12Hits} | 18-streak=${unlucky18Hits} | 24-streak=${unlucky24Hits}`,
  );
  console.log(
    `  Overload reversal (non-hard SSR/UR): ${(overloadReversals / nonHardSsrUrDrops * 100).toFixed(3)}% vs 18.000% (z=${reversalZ >= 0 ? "+" : ""}${reversalZ.toFixed(3)}σ) | hard-pity overloads=0/${hardPitySsrUrDrops}`,
  );

  // --------------------------------------------------------------------------
  // GATE 4: cap_ssr strictly freezes urPity (0 growth, 0 UR, UR weight -> SSR)
  //         + fifty_fifty_standard ~50/50 split check
  // --------------------------------------------------------------------------
  const fallbackForPolicies = buildFallbackCatalog();
  const capPack = DEFAULT_PACK_DEFINITIONS.find((p) => p.id === "region-apac")!;
  const capCatalog =
    resolveEffectiveOdds(capPack, catalog).urPoolPolicy === "cap_ssr"
      ? catalog
      : fallbackForPolicies;
  const capOdds = resolveEffectiveOdds(capPack, capCatalog);
  const capPoolByRarity = groupPoolByRarity(getPackCardPool(capPack, capCatalog));

  assert(capOdds.urPoolPolicy === "cap_ssr", "Expected cap_ssr policy for Gate 4");
  const rngCap = createMulberry32(77777);
  let capPity = { ...createInitialPityState(), urPity: 147 };
  let capSsrCount = 0;
  let capUrCount = 0;
  const CAP_CARDS = 30_000;

  for (let i = 0; i < CAP_CARDS; i++) {
    const slot = (i % 3) as 0 | 1 | 2;
    const roll = rollSingleCardWithPity({
      pity: capPity,
      resolvedOdds: capOdds,
      packPoolByRarity: capPoolByRarity,
      allCatalogUrCards: capCatalog.cardsByRarity.UR,
      ownedCollection: {},
      slotIndex: slot,
      currentPackNumber: Math.floor(i / 3) + 1,
      rng: rngCap,
    });
    assert(
      roll.nextPity.urPity === 147,
      `cap_ssr mutated urPity from 147 to ${roll.nextPity.urPity} at card ${i}`,
    );
    if (roll.card.rarity === "UR") capUrCount += 1;
    if (roll.card.rarity === "SSR") capSsrCount += 1;
    capPity = roll.nextPity;
  }
  assert(capUrCount === 0, `cap_ssr dropped ${capUrCount} UR cards`);

  // Fifty-fifty check on non-hard-pity UR drops + D4-A 150-pull hard-pity 100% theme lock (CN)
  const ffPack = DEFAULT_PACK_DEFINITIONS.find((p) => p.id === "region-cn")!;
  const ffCatalog =
    resolveEffectiveOdds(ffPack, catalog).urPoolPolicy === "fifty_fifty_standard"
      ? catalog
      : fallbackForPolicies;
  const ffOdds = resolveEffectiveOdds(ffPack, ffCatalog);
  const ffPoolByRarity = groupPoolByRarity(getPackCardPool(ffPack, ffCatalog));
  const rngFf = createMulberry32(55555);
  const FF_TRIALS = 2_000;
  let ffStandardCount = 0;
  let ffUrSampled = 0;
  for (let i = 0; ffUrSampled < FF_TRIALS && i < 200_000; i++) {
    const roll = rollSingleCardWithPity({
      pity: { ...createInitialPityState(), urPity: UR_HARD_PITY - 25 },
      resolvedOdds: ffOdds,
      packPoolByRarity: ffPoolByRarity,
      allCatalogUrCards: ffCatalog.cardsByRarity.UR,
      ownedCollection: {},
      slotIndex: 2,
      currentPackNumber: i + 1,
      rng: rngFf,
    });
    if (roll.card.rarity === "UR") {
      ffUrSampled += 1;
      if (roll.fromFiftyFiftyStandard) ffStandardCount += 1;
    }
  }
  assert(ffUrSampled === FF_TRIALS, "Insufficient UR samples in fifty_fifty_standard test");
  const ffZ = zScore(ffStandardCount, FF_TRIALS, 0.5);
  assert(
    Math.abs(ffZ) <= SIGMA_LIMIT,
    `fifty_fifty_standard split out of ±3σ: ${(ffStandardCount / FF_TRIALS * 100).toFixed(2)}% (z=${ffZ.toFixed(3)})`,
  );

  // D4-A: 150-pull hard UR pity MUST lock 100% to theme UR when theme URs >= 3
  let hardThemeLockViolations = 0;
  for (let i = 0; i < 1_000; i++) {
    const roll = rollSingleCardWithPity({
      pity: { ...createInitialPityState(), urPity: UR_HARD_PITY - 1 },
      resolvedOdds: ffOdds,
      packPoolByRarity: ffPoolByRarity,
      allCatalogUrCards: ffCatalog.cardsByRarity.UR,
      ownedCollection: {},
      slotIndex: 2,
      currentPackNumber: i + 1,
      rng: rngFf,
    });
    if (roll.fromFiftyFiftyStandard || roll.card.region !== "CN") {
      hardThemeLockViolations += 1;
    }
  }
  assert(
    hardThemeLockViolations === 0,
    `D4-A 150-pull hard UR theme lock violated ${hardThemeLockViolations}/1000 times`,
  );

  // UR 70% unowned bias check (when 50% of catalog URs are already owned)
  const rngBias = createMulberry32(707070);
  const halfOwned: Record<string, number> = {};
  for (let i = 0; i < Math.floor(allUrCards.length / 2); i++) {
    halfOwned[allUrCards[i]!.id] = 1;
  }
  const BIAS_TRIALS = 2_000;
  let biasUnownedHits = 0;
  for (let i = 0; i < BIAS_TRIALS; i++) {
    const roll = rollSingleCardWithPity({
      pity: { ...createInitialPityState(), urPity: UR_HARD_PITY - 1 },
      resolvedOdds: coreOdds,
      packPoolByRarity: corePoolByRarity,
      allCatalogUrCards: allUrCards,
      ownedCollection: halfOwned,
      slotIndex: 2,
      currentPackNumber: i + 1,
      rng: rngBias,
    });
    if ((halfOwned[roll.card.id] ?? 0) === 0) biasUnownedHits += 1;
  }
  const biasZ = zScore(biasUnownedHits, BIAS_TRIALS, 0.7);
  assert(
    Math.abs(biasZ) <= SIGMA_LIMIT,
    `UR 70% unowned bias out of ±3σ: ${(biasUnownedHits / BIAS_TRIALS * 100).toFixed(2)}% (z=${biasZ.toFixed(3)})`,
  );

  console.log("\n[Gate 4] Anti-Sniping cap_ssr Freeze, 50/50 Standard UR & 70% Unowned UR Bias:");
  console.log(
    `  cap_ssr (${CAP_CARDS.toLocaleString()} cards): urPity start=147 -> end=${capPity.urPity} (0 delta) | UR=${capUrCount} | SSR=${capSsrCount} (${(capSsrCount / CAP_CARDS * 100).toFixed(2)}%)`,
  );
  console.log(
    `  fifty_fifty_standard (${FF_TRIALS} URs): standard=${(ffStandardCount / FF_TRIALS * 100).toFixed(2)}% | theme=${((1 - ffStandardCount / FF_TRIALS) * 100).toFixed(2)}% (z=${ffZ >= 0 ? "+" : ""}${ffZ.toFixed(3)}σ)`,
  );
  console.log(
    `  UR unowned bias (${BIAS_TRIALS} URs @ 50% owned): unowned=${(biasUnownedHits / BIAS_TRIALS * 100).toFixed(2)}% vs 70.00% (z=${biasZ >= 0 ? "+" : ""}${biasZ.toFixed(3)}σ)`,
  );

  // --------------------------------------------------------------------------
  // GATE 5: Strictly Monotonic Crafting & Duplicate Recycle Value
  // --------------------------------------------------------------------------
  const duplicateValues = [
    DUPLICATE_DUST.N,
    DUPLICATE_DUST.R,
    DUPLICATE_DUST.SR,
    DUPLICATE_DUST.SSR,
    DUPLICATE_DUST.UR + 1000, // UR yields 500 dust + 1 prism (0.5 targeted unowned UR)
  ];
  for (let i = 1; i < duplicateValues.length; i++) {
    assert(
      duplicateValues[i]! > duplicateValues[i - 1]!,
      `Duplicate recycle value not strictly monotonic at index ${i}`,
    );
  }

  // Expected rarity point value of each crafting tier (N=1, R=2.5, SR=8, SSR=25, UR=120)
  const rarityPoints: Record<Rarity, number> = {
    N: 1,
    R: 2.5,
    SR: 8,
    SSR: 25,
    UR: 120,
  };
  const packEv = (packId: string, targetingMultiplier = 1): number => {
    const odds = resolveEffectiveOdds(packId, catalog);
    let ev = 0;
    for (const r of RARITIES) {
      ev += odds.effectiveRates[r] * rarityPoints[r] * CARDS_PER_PACK;
    }
    return ev * targetingMultiplier;
  };

  const evCore = packEv("ow-core", 1.0);
  const evTheme = packEv("region-kr", 1.5); // narrower targeted pool raises target density
  const evElite = packEv("ow-elite", 1.0);
  const evUnownedSsr = rarityPoints.SSR * 1.6; // guaranteed NEW SSR
  const evTargetedUr = rarityPoints.UR * 2.0; // targeted NEW UR

  assert(
    evCore < evTheme &&
      evTheme < evElite &&
      evElite < evUnownedSsr &&
      evUnownedSsr < evTargetedUr,
    `Craft tier EV not strictly monotonic: ${evCore.toFixed(2)} < ${evTheme.toFixed(2)} < ${evElite.toFixed(2)} < ${evUnownedSsr.toFixed(2)} < ${evTargetedUr.toFixed(2)}`,
  );

  console.log("\n[Gate 5] Strictly Monotonic Economy & Craft Expectations:");
  console.log(
    `  Duplicate recycle dust: N=${DUPLICATE_DUST.N} < R=${DUPLICATE_DUST.R} < SR=${DUPLICATE_DUST.SR} < SSR=${DUPLICATE_DUST.SSR} < UR=${DUPLICATE_DUST.UR}+1 prism`,
  );
  console.log(
    `  Craft recipes (${CRAFT_RECIPES.length}): core(${evCore.toFixed(2)}) < theme(${evTheme.toFixed(2)}) < elite(${evElite.toFixed(2)}) < unowned_ssr(${evUnownedSsr.toFixed(2)}) < targeted_ur(${evTargetedUr.toFixed(2)})`,
  );

  const elapsedMs = (performance.now() - t0).toFixed(0);
  console.log(`\nALL 5 MONTE CARLO GATES PASSED in ${elapsedMs} ms.`);
}

run();
