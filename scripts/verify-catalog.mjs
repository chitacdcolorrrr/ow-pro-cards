#!/usr/bin/env node
// Independent catalog & SVG asset invariant verifier (pure Node ESM, zero external dependencies).
// Enforces all Phase 1 MVP data, historical accuracy (2026 audit), copyright, synergy integrity, and Brotli budget red lines.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const DATA_DIR = path.join(ROOT, "apps", "web", "public", "data");
const CATALOG_PATH = path.join(DATA_DIR, "catalog-v1.json");
const SYNERGIES_PATH = path.join(DATA_DIR, "synergies-v1.json");
const FOLIOS_PATH = path.join(DATA_DIR, "folios-v1.json");
const I18N_LOCALES = ["en", "es"];
const MAX_SIDECAR_BROTLI_BYTES = 12 * 1024;
const PATTERNS_PATH = path.join(ROOT, "apps", "web", "src", "lib", "assets", "card-patterns.ts");
const BRAND_ICONS_PATH = path.join(ROOT, "apps", "web", "src", "lib", "assets", "brand-icons.ts");
const CORE_DIST_PATH = path.join(ROOT, "packages", "core", "dist", "index.js");

const REGIONS = ["KR", "NA", "EMEA", "CN", "APAC"];
const ERAS = ["APEX", "OWL", "OWCS", "OWWC"];
const ROLES = ["TANK", "DAMAGE", "SUPPORT", "FLEX"];
const CONCRETE_ROLES = ["TANK", "DAMAGE", "SUPPORT"];
const ROLE_BITS = { TANK: 1, DAMAGE: 2, SUPPORT: 4 };
const EDITIONS = ["CAREER", "ORIGIN", "ROLE_STAR", "ICON", "MVP", "CHAMPION"];
const RARITIES = ["N", "R", "SR", "SSR", "UR"];
const EXPECTED_COLS = [
  "id",
  "playerId",
  "handle",
  "country",
  "region",
  "era",
  "seasonLabel",
  "teamIdx",
  "primaryRole",
  "eligibleMask",
  "subRoleIdx",
  "heroIdxList",
  "synergyIdxList",
  "edition",
  "rarity",
  "ovr",
  "stats6",
  "ratingSource",
  "patternSeed",
  "liquipediaSlug",
  "realName",
  "honors",
  "scoutNote",
];

let checks = 0;
const failures = [];

function assert(cond, msg) {
  checks++;
  if (!cond) {
    failures.push(msg);
  }
}

function brotliSize(bufOrStr) {
  const buf = typeof bufOrStr === "string" ? Buffer.from(bufOrStr, "utf8") : bufOrStr;
  return zlib.brotliCompressSync(buf, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
    },
  }).length;
}

function computeUrPolicy(urCount) {
  if (urCount >= 8) return "full";
  if (urCount >= 3) return "fifty_fifty_standard";
  return "cap_ssr";
}

function decodeRows(catalog) {
  const { dicts, rows } = catalog;
  return rows.map((row) => {
    const team = dicts.teams[row[7]];
    const teamColors = dicts.teamColors[row[7]];
    const eligibleRoles = CONCRETE_ROLES.filter((r) => (row[9] & ROLE_BITS[r]) !== 0);
    return {
      id: row[0],
      playerId: row[1],
      handle: row[2],
      country: row[3],
      region: REGIONS[row[4]],
      era: ERAS[row[5]],
      seasonLabel: row[6],
      teamCode: team?.[0],
      teamName: team?.[1],
      teamColors,
      primaryRole: ROLES[row[8]],
      eligibleRoles,
      subRole: dicts.subRoles[row[10]],
      signatureHeroes: row[11].map((i) => dicts.heroes[i]),
      synergyTeamIds: row[12].map((i) => dicts.synergyTeams[i]),
      edition: EDITIONS[row[13]],
      rarity: RARITIES[row[14]],
      ovr: row[15],
      stats: row[16],
      ratingSource: row[17] === 1 ? "curated" : "algorithmic",
      patternSeed: row[18],
      liquipediaSlug: row[19],
      realName: row[20] ?? null,
      honors: row[21] ?? null,
      scoutNote: row[22] ?? null,
    };
  });
}

async function run() {
  // 1. Files exist & JSON valid
  assert(fs.existsSync(CATALOG_PATH), `Missing ${CATALOG_PATH}`);
  assert(fs.existsSync(SYNERGIES_PATH), `Missing ${SYNERGIES_PATH}`);
  assert(fs.existsSync(FOLIOS_PATH), `Missing ${FOLIOS_PATH}`);
  for (const loc of I18N_LOCALES) {
    const catPath = path.join(DATA_DIR, `catalog-i18n-${loc}-v1.json`);
    const folPath = path.join(DATA_DIR, `folios-i18n-${loc}-v1.json`);
    assert(fs.existsSync(catPath), `Missing ${catPath}`);
    assert(fs.existsSync(folPath), `Missing ${folPath}`);
  }
  assert(fs.existsSync(PATTERNS_PATH), `Missing ${PATTERNS_PATH}`);
  assert(fs.existsSync(BRAND_ICONS_PATH), `Missing ${BRAND_ICONS_PATH}`);
  if (failures.length) {
    reportAndExit();
  }

  const catalogRaw = fs.readFileSync(CATALOG_PATH, "utf8");
  const synergiesRaw = fs.readFileSync(SYNERGIES_PATH, "utf8");
  const catalog = JSON.parse(catalogRaw);
  const synergiesFile = JSON.parse(synergiesRaw);

  // 2. Wire format & CC BY-SA 3.0 compliance
  assert(catalog.schemaVersion === 1, `Expected schemaVersion === 1, got ${catalog.schemaVersion}`);
  assert(catalog.license === "CC BY-SA 3.0", `Expected license "CC BY-SA 3.0", got ${catalog.license}`);
  assert(
    catalog.attribution?.source?.includes("Liquipedia") &&
      catalog.attribution?.licenseUrl?.includes("creativecommons.org/licenses/by-sa/3.0"),
    "Missing Liquipedia / CC BY-SA 3.0 attribution header"
  );
  assert(
    JSON.stringify(catalog.cols) === JSON.stringify(EXPECTED_COLS),
    `cols mismatch: ${JSON.stringify(catalog.cols)}`
  );
  assert(
    Array.isArray(catalog.dicts?.teams) &&
      Array.isArray(catalog.dicts?.teamColors) &&
      catalog.dicts.teams.length === catalog.dicts.teamColors.length,
    "dicts.teams and dicts.teamColors length mismatch"
  );
  for (let i = 0; i < catalog.dicts.teams.length; i++) {
    const [code, name] = catalog.dicts.teams[i];
    const [c1, c2] = catalog.dicts.teamColors[i];
    assert(/^[A-Z0-9]{2,4}$/.test(code), `Invalid teamCode "${code}" (must be 2-4 uppercase alphanumeric)`);
    assert(typeof name === "string" && name.length >= 2, `Invalid teamName for "${code}"`);
    assert(/^#[0-9A-Fa-f]{6}$/.test(c1) && /^#[0-9A-Fa-f]{6}$/.test(c2), `Invalid teamColors for "${code}"`);
  }
  assert(
    synergiesFile.license === "CC BY-SA 3.0" &&
      JSON.stringify(synergiesFile.synergies) === JSON.stringify(catalog.synergies),
    "synergies-v1.json does not match embedded catalog.synergies"
  );

  // 3. Brotli budget checks
  const catalogBr = brotliSize(catalogRaw);
  assert(catalogBr <= 20 * 1024, `catalog-v1.json Brotli ${catalogBr} B exceeds 20 KB (${20 * 1024} B)`);

  // 4. Decode & validate cards
  const cards = decodeRows(catalog);
  const synergies = catalog.synergies;

  assert(cards.length >= 300 && cards.length <= 360, `Card count ${cards.length} out of [300, 360]`);
  const urCards = cards.filter((c) => c.rarity === "UR");
  assert(urCards.length >= 32 && urCards.length <= 36, `UR count ${urCards.length} out of [32, 36]`);

  const cardIdSet = new Set();
  const playerIdsInCatalog = new Set();
  const playerIdentityMap = new Map();
  const patternSeedCounts = new Array(24).fill(0);
  const forbiddenUrlRe = /https?:\/\/|data:image|\.(png|jpg|jpeg|webp|gif|svg)\b|blizzard/i;

  for (const c of cards) {
    assert(!cardIdSet.has(c.id), `Duplicate card.id: ${c.id}`);
    cardIdSet.add(c.id);
    playerIdsInCatalog.add(c.playerId);

    // Prevent accidental playerId collision between distinct people
    if (playerIdentityMap.has(c.playerId)) {
      const prev = playerIdentityMap.get(c.playerId);
      assert(
        prev.handle.toLowerCase() === c.handle.toLowerCase() && prev.country === c.country,
        `playerId "${c.playerId}" collision: (${prev.handle}/${prev.country}) vs (${c.handle}/${c.country}) on ${c.id}`
      );
    } else {
      playerIdentityMap.set(c.playerId, { handle: c.handle, country: c.country });
    }

    assert(/^[A-Z]{2}$/.test(c.country), `Invalid ISO country "${c.country}" on ${c.id}`);
    assert(REGIONS.includes(c.region), `Invalid region on ${c.id}`);
    assert(ERAS.includes(c.era), `Invalid era on ${c.id}`);
    assert(ROLES.includes(c.primaryRole), `Invalid primaryRole on ${c.id}`);
    assert(c.eligibleRoles.length >= 1, `Empty eligibleRoles on ${c.id}`);
    if (c.primaryRole === "FLEX") {
      assert(c.eligibleRoles.length >= 2, `FLEX card ${c.id} must have >= 2 eligibleRoles`);
    }
    assert(
      c.signatureHeroes.length >= 1 && c.signatureHeroes.length <= 3,
      `Card ${c.id} must have 1-3 signatureHeroes, got ${c.signatureHeroes.length}`
    );
    for (const h of c.signatureHeroes) {
      assert(/^[a-z0-9-]+$/.test(h), `Non-slug hero "${h}" on ${c.id}`);
    }
    assert(Number.isInteger(c.ovr) && c.ovr >= 40 && c.ovr <= 99, `OVR ${c.ovr} out of [40, 99] on ${c.id}`);
    assert(
      Array.isArray(c.stats) && c.stats.length === 6 && c.stats.every((v) => Number.isInteger(v) && v >= 35 && v <= 99),
      `Invalid stats6 ${JSON.stringify(c.stats)} on ${c.id}`
    );
    assert(Number.isInteger(c.patternSeed) && c.patternSeed >= 0 && c.patternSeed <= 23, `Invalid patternSeed on ${c.id}`);
    patternSeedCounts[c.patternSeed]++;

    if (c.edition === "CAREER") {
      assert(c.ovr <= 92, `CAREER card ${c.id} exceeds 92 OVR (${c.ovr})`);
      assert(c.ratingSource === "algorithmic", `CAREER card ${c.id} must be algorithmic`);
    }
    if (c.rarity === "UR") {
      assert(c.ovr >= 94 && c.ovr <= 99, `UR card ${c.id} OVR ${c.ovr} out of [94, 99]`);
      assert(c.ratingSource === "curated", `UR card ${c.id} must be curated`);
    }
    if (c.ratingSource === "curated" && (c.rarity === "UR" || c.rarity === "SSR")) {
      assert(
        typeof c.scoutNote === "string" && /[\u4e00-\u9fff]/.test(c.scoutNote),
        `Curated ${c.rarity} card ${c.id} missing Chinese scoutNote`
      );
    }

    // Copyright / 0-external-URL scan across card strings
    const cardStrings = [
      c.id,
      c.playerId,
      c.handle,
      c.seasonLabel,
      c.teamCode,
      c.teamName,
      c.subRole,
      c.liquipediaSlug,
      c.realName || "",
      c.scoutNote || "",
      ...c.signatureHeroes,
      ...(c.honors || []),
    ];
    for (const s of cardStrings) {
      assert(!forbiddenUrlRe.test(s), `Forbidden URL/image/trademark string in ${c.id}: "${s}"`);
    }
  }

  // 5. Coverage, Zero Ghost Rarities & Pool-Depth Policies
  const pools = [
    { name: "ow-core", cards },
    ...REGIONS.map((r) => ({ name: `region-${r.toLowerCase()}`, cards: cards.filter((c) => c.region === r) })),
    ...ERAS.map((e) => ({ name: `era-${e.toLowerCase()}`, cards: cards.filter((c) => c.era === e) })),
    ...CONCRETE_ROLES.map((r) => ({
      name: `role-${r.toLowerCase()}`,
      cards: cards.filter((c) => c.eligibleRoles.includes(r)),
    })),
  ];

  const poolSummary = [];
  let hasFiftyFifty = false;
  let hasCapSsr = false;

  for (const pool of pools) {
    const counts = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
    for (const c of pool.cards) counts[c.rarity]++;
    const policy = computeUrPolicy(counts.UR);
    poolSummary.push({ name: pool.name, total: pool.cards.length, counts, policy });

    // Zero ghost rarities in N/R/SR/SSR for every pool
    for (const r of ["N", "R", "SR", "SSR"]) {
      assert(counts[r] >= 2, `Pool ${pool.name} has insufficient ${r} cards (${counts[r]} < 2)`);
    }
    if (pool.name.startsWith("region-") || pool.name.startsWith("era-")) {
      if (policy === "fifty_fifty_standard") hasFiftyFifty = true;
      if (policy === "cap_ssr") hasCapSsr = true;
    }
  }

  // Core, KR, TANK, DAMAGE, SUPPORT must all be full (>=8 UR)
  for (const reqFull of ["ow-core", "region-kr", "role-tank", "role-damage", "role-support"]) {
    const p = poolSummary.find((x) => x.name === reqFull);
    assert(p && p.policy === "full", `Pool ${reqFull} expected policy "full" (>=8 UR), got ${p?.policy} (${p?.counts.UR} UR)`);
  }
  assert(hasFiftyFifty, "Expected at least 1 region/era pool naturally hitting fifty_fifty_standard (3-7 UR)");
  assert(hasCapSsr, "Expected at least 1 region/era pool naturally hitting cap_ssr (<3 UR)");

  // 6. Synergies (20-24) & Zero Broken Links
  assert(synergies.length >= 20 && synergies.length <= 24, `Synergy count ${synergies.length} out of [20, 24]`);
  const synById = new Map();
  for (const syn of synergies) {
    assert(!synById.has(syn.id), `Duplicate synergy id: ${syn.id}`);
    synById.set(syn.id, syn);
    assert(Array.isArray(syn.playerIds) && syn.playerIds.length >= syn.minMembers, `Synergy ${syn.id} too few playerIds`);
    for (const pid of syn.playerIds) {
      assert(playerIdsInCatalog.has(pid), `Broken synergy link: ${syn.id} references missing playerId "${pid}"`);
    }
    const taggedPlayers = new Set(
      cards.filter((c) => c.synergyTeamIds.includes(syn.id)).map((c) => c.playerId)
    );
    assert(
      taggedPlayers.size >= syn.minMembers,
      `Synergy ${syn.id} has only ${taggedPlayers.size} tagged players (< minMembers ${syn.minMembers})`
    );
  }
  for (const c of cards) {
    for (const sid of c.synergyTeamIds) {
      assert(synById.has(sid), `Broken card synergyTeamId "${sid}" on ${c.id}`);
    }
  }

  // 7. 2026 Historical Accuracy Red Lines (04-verification-audit.md)
  const cr2425 = synById.get("owcs-cr-2425");
  const cr2026 = synById.get("owcs-cr-2026");
  const zeta2026 = synById.get("owcs-zeta-2026");
  const tm2025 = synById.get("owcs-tm-2025");

  assert(cr2425 && cr2425.playerIds.includes("shu"), "owcs-cr-2425 must include shu");
  assert(cr2026 && !cr2026.playerIds.includes("shu"), "HISTORICAL RED LINE: owcs-cr-2026 must NOT include shu!");
  const expectedCr2026 = ["ch0r0ng", "heesang", "junbin", "lip", "max", "stalk3r", "vigilante"];
  assert(
    cr2026 && JSON.stringify([...cr2026.playerIds].sort()) === JSON.stringify(expectedCr2026),
    `owcs-cr-2026 roster mismatch: ${JSON.stringify(cr2026?.playerIds)}`
  );

  // Check every Shu card strictly never binds to 2026 CR
  const shuCards = cards.filter((c) => c.playerId === "shu");
  assert(shuCards.length >= 2, "Expected Shu cards for CR 2024-2025 and ZETA 2026");
  for (const sc of shuCards) {
    assert(!sc.synergyTeamIds.includes("owcs-cr-2026"), `HISTORICAL RED LINE: Shu card ${sc.id} linked to owcs-cr-2026!`);
    assert(
      !(sc.teamCode === "CR" && sc.seasonLabel.includes("2026")),
      `HISTORICAL RED LINE: Shu card ${sc.id} has 2026 CR seasonLabel!`
    );
  }

  const properZeta = cards.find((c) => c.id === "proper@2026-owcs-zeta");
  const shuZeta = cards.find((c) => c.id === "shu@2026-owcs-zeta");
  assert(zeta2026 && zeta2026.playerIds.includes("proper") && zeta2026.playerIds.includes("shu"), "owcs-zeta-2026 must include proper and shu");
  assert(properZeta && properZeta.rarity === "UR" && properZeta.teamCode === "ZETA", "Missing UR proper@2026-owcs-zeta");
  assert(shuZeta && shuZeta.rarity === "UR" && shuZeta.teamCode === "ZETA" && shuZeta.edition === "MVP", "Missing UR MVP shu@2026-owcs-zeta");

  const expectedTm2025 = ["funnyastro", "ksaa", "quartz", "simple", "tvnt", "youbi"];
  assert(
    tm2025 &&
      tm2025.region === "EMEA" &&
      JSON.stringify([...tm2025.playerIds].sort()) === JSON.stringify(expectedTm2025),
    "owcs-tm-2025 must be EMEA with KSAA/Quartz/Youbi/TVNT/FunnyAstro/Simple"
  );

  // All 6 OWL MVPs & APEX/OWWC bonds
  for (const mvpPid of ["jjonak", "sinatraa", "fleta", "leave", "proper", "someone"]) {
    const found = cards.find((c) => c.playerId === mvpPid && c.era === "OWL" && c.edition === "MVP" && c.rarity === "UR");
    assert(Boolean(found), `Missing OWL MVP UR card for ${mvpPid}`);
  }
  for (const reqSyn of [
    "apex-nv-s1",
    "apex-lh-dynasty",
    "apex-gcb-s4",
    "apex-ra-pink",
    "owl-ldn-2018",
    "owl-sfs-dynasty",
    "owl-shd-2021",
    "owl-dal-2022",
    "owl-fla-2023",
    "owl-mvps",
    "owwc-kor-tri",
    "owwc-kor-2026",
    "owwc-usa-2019",
    "owwc-ksa-2023",
    "owwc-chn-silver",
  ]) {
    assert(synById.has(reqSyn), `Missing required historical synergy ${reqSyn}`);
  }

  // 7b. Verify lazy-loaded Micro-Folios shard (folios-v1.json: 30-40 folios, 3-5 cards each, 0 broken links, 2026 red line)
  const foliosRaw = fs.readFileSync(FOLIOS_PATH, "utf8");
  const foliosFile = JSON.parse(foliosRaw);
  const folios = Array.isArray(foliosFile.folios) ? foliosFile.folios : [];
  assert(foliosFile.schemaVersion === 1, "folios-v1.json schemaVersion must be 1");
  assert(folios.length >= 30 && folios.length <= 40, `Micro-Folios count ${folios.length} out of [30, 40]`);
  const folioIdSet = new Set();
  let allSameCount = 0;
  let allDiffCount = 0;
  for (const f of folios) {
    assert(!folioIdSet.has(f.id), `Duplicate folio id: ${f.id}`);
    folioIdSet.add(f.id);
    assert(f.kind === "all_same" || f.kind === "all_different", `Invalid folio kind on ${f.id}`);
    if (f.kind === "all_same") allSameCount += 1;
    if (f.kind === "all_different") allDiffCount += 1;
    assert(Array.isArray(f.cardIds) && f.cardIds.length >= 3 && f.cardIds.length <= 5, `Folio ${f.id} cardIds count must be 3-5`);
    assert(Array.isArray(f.slotLabels) && f.slotLabels.length === f.cardIds.length, `Folio ${f.id} slotLabels mismatch`);
    assert(typeof f.curatorEssay === "string" && /[\u4e00-\u9fff]/.test(f.curatorEssay) && f.curatorEssay.length >= 25, `Folio ${f.id} missing Chinese curatorEssay`);
    assert(!forbiddenUrlRe.test(f.curatorEssay) && !forbiddenUrlRe.test(f.title), `Forbidden URL/trademark string in folio ${f.id}`);
    for (const cid of f.cardIds) {
      assert(cardIdSet.has(cid), `Broken folio link: ${f.id} references missing cardId "${cid}"`);
    }
    if (f.id.includes("cr-2026")) {
      assert(!f.cardIds.some((cid) => cid.startsWith("shu@")), `HISTORICAL RED LINE: 2026 CR folio ${f.id} must NOT include Shu!`);
    }
  }
  assert(allSameCount >= 12 && allDiffCount >= 10, `Micro-Folios dual symmetry imbalanced: all_same=${allSameCount}, all_different=${allDiffCount}`);

  // 7c. Verify i18n sidecar JSONs (catalog-i18n-{en,es}-v1.json & folios-i18n-{en,es}-v1.json)
  const cjkRe = /[\u4e00-\u9fff]/;
  const curatedCards = cards.filter((c) => c.ratingSource === "curated");
  const curatedIdSet = new Set(curatedCards.map((c) => c.id));
  const sidecarBrReport = [];

  for (const loc of I18N_LOCALES) {
    // Catalog i18n sidecar
    const catFile = `catalog-i18n-${loc}-v1.json`;
    const catRaw = fs.readFileSync(path.join(DATA_DIR, catFile), "utf8");
    const catBr = brotliSize(catRaw);
    sidecarBrReport.push(`${catFile}=${catBr} B (${(catBr / 1024).toFixed(2)} KB <= 12 KB)`);
    assert(catBr <= MAX_SIDECAR_BROTLI_BYTES, `${catFile} Brotli ${catBr} B exceeds 12 KB (${MAX_SIDECAR_BROTLI_BYTES} B)`);
    assert(!cjkRe.test(catRaw), `${catFile} contains unexpected CJK characters`);
    assert(!forbiddenUrlRe.test(catRaw), `${catFile} contains forbidden URL/image/trademark string`);

    const catSidecar = JSON.parse(catRaw);
    assert(catSidecar.schemaVersion === 1, `${catFile} schemaVersion must be 1`);
    assert(catSidecar.locale === loc, `${catFile} locale expected "${loc}", got "${catSidecar.locale}"`);
    assert(catSidecar.cards && typeof catSidecar.cards === "object" && !Array.isArray(catSidecar.cards), `${catFile} missing cards map`);
    assert(catSidecar.synergies && typeof catSidecar.synergies === "object" && !Array.isArray(catSidecar.synergies), `${catFile} missing synergies map`);

    const sidecarCardIds = Object.keys(catSidecar.cards || {});
    assert(
      sidecarCardIds.length === curatedCards.length,
      `${catFile} curated card count mismatch: ${sidecarCardIds.length} vs ${curatedCards.length}`
    );
    for (const cid of sidecarCardIds) {
      assert(curatedIdSet.has(cid), `${catFile} contains unknown/non-curated card id "${cid}"`);
    }
    for (const c of curatedCards) {
      const entry = catSidecar.cards?.[c.id];
      assert(Boolean(entry && typeof entry === "object"), `${catFile} missing curated card "${c.id}"`);
      if (!entry) continue;
      const baseHonorsLen = Array.isArray(c.honors) ? c.honors.length : 0;
      if (baseHonorsLen > 0) {
        assert(
          Array.isArray(entry.honors) && entry.honors.length === baseHonorsLen,
          `${catFile} honors length mismatch on "${c.id}": got ${entry.honors?.length}, expected ${baseHonorsLen}`
        );
        for (const h of entry.honors || []) {
          assert(typeof h === "string" && h.trim().length > 0, `${catFile} empty/non-string honor on "${c.id}"`);
          assert(!cjkRe.test(h), `${catFile} CJK character in honor on "${c.id}": "${h}"`);
          assert(!forbiddenUrlRe.test(h), `${catFile} forbidden string in honor on "${c.id}": "${h}"`);
        }
      } else {
        assert(
          entry.honors === undefined || (Array.isArray(entry.honors) && entry.honors.length === 0),
          `${catFile} unexpected honors on "${c.id}"`
        );
      }
      if (c.scoutNote) {
        assert(
          typeof entry.scoutNote === "string" && entry.scoutNote.trim().length > 0,
          `${catFile} missing/empty scoutNote on "${c.id}"`
        );
        if (typeof entry.scoutNote === "string") {
          assert(!cjkRe.test(entry.scoutNote), `${catFile} CJK character in scoutNote on "${c.id}"`);
          assert(!forbiddenUrlRe.test(entry.scoutNote), `${catFile} forbidden string in scoutNote on "${c.id}"`);
        }
      } else {
        assert(
          entry.scoutNote === undefined || entry.scoutNote === null,
          `${catFile} unexpected scoutNote on "${c.id}" (base has none)`
        );
      }
    }

    const sidecarSynIds = Object.keys(catSidecar.synergies || {});
    assert(
      sidecarSynIds.length === synergies.length,
      `${catFile} synergy count mismatch: ${sidecarSynIds.length} vs ${synergies.length}`
    );
    for (const sid of sidecarSynIds) {
      assert(synById.has(sid), `${catFile} contains unknown synergy id "${sid}"`);
    }
    for (const syn of synergies) {
      const entry = catSidecar.synergies?.[syn.id];
      assert(Boolean(entry && typeof entry === "object"), `${catFile} missing synergy "${syn.id}"`);
      if (!entry) continue;
      assert(typeof entry.name === "string" && entry.name.trim().length > 0, `${catFile} empty synergy name on "${syn.id}"`);
      assert(
        typeof entry.description === "string" && entry.description.trim().length > 0,
        `${catFile} empty synergy description on "${syn.id}"`
      );
      if (typeof entry.name === "string") {
        assert(!cjkRe.test(entry.name) && !forbiddenUrlRe.test(entry.name), `${catFile} invalid synergy name on "${syn.id}"`);
      }
      if (typeof entry.description === "string") {
        assert(
          !cjkRe.test(entry.description) && !forbiddenUrlRe.test(entry.description),
          `${catFile} invalid synergy description on "${syn.id}"`
        );
      }
    }

    // Folios i18n sidecar
    const folFile = `folios-i18n-${loc}-v1.json`;
    const folRaw = fs.readFileSync(path.join(DATA_DIR, folFile), "utf8");
    const folBr = brotliSize(folRaw);
    sidecarBrReport.push(`${folFile}=${folBr} B (${(folBr / 1024).toFixed(2)} KB <= 12 KB)`);
    assert(folBr <= MAX_SIDECAR_BROTLI_BYTES, `${folFile} Brotli ${folBr} B exceeds 12 KB (${MAX_SIDECAR_BROTLI_BYTES} B)`);
    assert(!cjkRe.test(folRaw), `${folFile} contains unexpected CJK characters`);
    assert(!forbiddenUrlRe.test(folRaw), `${folFile} contains forbidden URL/image/trademark string`);

    const folSidecar = JSON.parse(folRaw);
    assert(folSidecar.schemaVersion === 1, `${folFile} schemaVersion must be 1`);
    assert(folSidecar.locale === loc, `${folFile} locale expected "${loc}", got "${folSidecar.locale}"`);
    assert(folSidecar.folios && typeof folSidecar.folios === "object" && !Array.isArray(folSidecar.folios), `${folFile} missing folios map`);

    const sidecarFolioIds = Object.keys(folSidecar.folios || {});
    assert(
      sidecarFolioIds.length === folios.length,
      `${folFile} folio count mismatch: ${sidecarFolioIds.length} vs ${folios.length}`
    );
    for (const fid of sidecarFolioIds) {
      assert(folioIdSet.has(fid), `${folFile} contains unknown folio id "${fid}"`);
    }
    for (const f of folios) {
      const entry = folSidecar.folios?.[f.id];
      assert(Boolean(entry && typeof entry === "object"), `${folFile} missing folio "${f.id}"`);
      if (!entry) continue;
      assert(typeof entry.title === "string" && entry.title.trim().length > 0, `${folFile} empty title on "${f.id}"`);
      assert(typeof entry.subtitle === "string" && entry.subtitle.trim().length > 0, `${folFile} empty subtitle on "${f.id}"`);
      assert(
        Array.isArray(entry.slotLabels) && entry.slotLabels.length === f.cardIds.length,
        `${folFile} slotLabels length mismatch on "${f.id}": got ${entry.slotLabels?.length}, expected ${f.cardIds.length}`
      );
      for (const lbl of entry.slotLabels || []) {
        assert(typeof lbl === "string" && lbl.trim().length > 0, `${folFile} empty slotLabel on "${f.id}"`);
        assert(!cjkRe.test(lbl) && !forbiddenUrlRe.test(lbl), `${folFile} invalid slotLabel on "${f.id}": "${lbl}"`);
      }
      assert(
        typeof entry.curatorEssay === "string" && entry.curatorEssay.trim().length >= 25,
        `${folFile} missing/short curatorEssay on "${f.id}"`
      );
      for (const str of [entry.title, entry.subtitle, entry.curatorEssay]) {
        if (typeof str === "string") {
          assert(!cjkRe.test(str) && !forbiddenUrlRe.test(str), `${folFile} invalid text on "${f.id}"`);
        }
      }
    }
  }

  // 8. Verify SVG Assets (card-patterns.ts & brand-icons.ts)
  const patternsSource = fs.readFileSync(PATTERNS_PATH, "utf8");
  const patternsBr = brotliSize(patternsSource);
  assert(patternsBr <= 18 * 1024, `card-patterns.ts Brotli ${patternsBr} B exceeds 18 KB`);
  const svgMatches = [...patternsSource.matchAll(/"svg":\s*"(<svg[\s\S]*?<\/svg>)"/g)];
  assert(svgMatches.length === 24, `Expected 24 SVG entries in card-patterns.ts, found ${svgMatches.length}`);
  const svgOnlyBr = brotliSize(svgMatches.map((m) => JSON.parse(`"${m[1]}"`)).join("\n"));
  assert(svgOnlyBr <= 18 * 1024, `24 SVG patterns Brotli ${svgOnlyBr} B exceeds 18 KB`);
  assert(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)|<image\b|@font-face/i.test(patternsSource), "card-patterns.ts contains forbidden external asset reference");

  const brandSource = fs.readFileSync(BRAND_ICONS_PATH, "utf8");
  const hqhMatch = brandSource.match(/export const HQH_RETURN_MARK_SVG = ("[\s\S]*?") as const;/);
  assert(Boolean(hqhMatch), "HQH_RETURN_MARK_SVG not found in brand-icons.ts");
  let hqhBytes = -1;
  if (hqhMatch) {
    const hqhSvg = JSON.parse(hqhMatch[1]);
    hqhBytes = Buffer.byteLength(hqhSvg, "utf8");
    assert(hqhBytes > 0 && hqhBytes < 600, `HQH_RETURN_MARK_SVG is ${hqhBytes} B (must be < 600 B)`);
    assert(!/font-family|@font-face|<image\b/i.test(hqhSvg), "HQH_RETURN_MARK_SVG must not depend on fonts or images");
  }
  for (const role of ROLES) {
    assert(brandSource.includes(`"${role}":`), `brand-icons.ts missing role icon ${role}`);
  }
  assert(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)|<image\b/i.test(brandSource), "brand-icons.ts contains forbidden external asset reference");

  // 9. Cross-package round-trip decode check against @ow-pro-cards/core (if built)
  let coreDecodeStatus = "skipped (packages/core/dist not built)";
  if (fs.existsSync(CORE_DIST_PATH)) {
    const core = await import(pathToFileURL(CORE_DIST_PATH).href);
    const decoded = core.decodeColumnarCatalog(catalog);
    assert(decoded.cards.length === cards.length, `Core decode card count mismatch: ${decoded.cards.length} vs ${cards.length}`);
    assert(decoded.synergies.length === synergies.length, `Core decode synergy count mismatch`);
    const index = core.buildCatalogIndex(decoded.cards, decoded.synergies, {
      license: decoded.license,
      attribution: decoded.attribution,
    });
    assert(index.cards.length === cards.length, "Core buildCatalogIndex card count mismatch");
    coreDecodeStatus = `PASS (${decoded.cards.length} cards, ${decoded.synergies.length} synergies)`;
  }

  // Report summary
  console.log(`[verify-catalog] Checks: ${checks} | Failures: ${failures.length}`);
  console.log(`  Total cards: ${cards.length} (UR=${urCards.length}, Curated=${cards.filter((c) => c.ratingSource === "curated").length}, Career=${cards.filter((c) => c.edition === "CAREER").length})`);
  console.log(`  Synergies: ${synergies.length} (0 broken links)`);
  console.log(`  Brotli sizes: catalog-v1.json=${catalogBr} B (${(catalogBr / 1024).toFixed(2)} KB <= 20 KB) | 24 SVG=${svgOnlyBr} B (${(svgOnlyBr / 1024).toFixed(2)} KB <= 18 KB) | card-patterns.ts=${patternsBr} B | hqh SVG=${hqhBytes} B (< 600 B)`);
  console.log(`  i18n sidecars: ${sidecarBrReport.join(" | ")}`);
  console.log(`  Core decode interop: ${coreDecodeStatus}`);
  console.log(`  Pool depth & urPoolPolicy matrix:`);
  for (const p of poolSummary) {
    const { N, R, SR, SSR, UR } = p.counts;
    console.log(
      `    ${p.name.padEnd(14)} total=${String(p.total).padStart(3)} | N=${String(N).padStart(2)} R=${String(R).padStart(2)} SR=${String(SR).padStart(2)} SSR=${String(SSR).padStart(2)} UR=${String(UR).padStart(2)} | ${p.policy}`
    );
  }

  reportAndExit();
}

function reportAndExit() {
  if (failures.length > 0) {
    console.error(`\n[verify-catalog] FAILED (${failures.length} error(s)):`);
    for (const f of failures) {
      console.error(`  - ${f}`);
    }
    process.exit(1);
  }
  console.log(`\n[verify-catalog] ALL INVARIANTS PASSED.`);
}

run();
