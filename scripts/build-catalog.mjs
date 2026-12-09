#!/usr/bin/env node
// Pure Node ESM catalog compiler (zero external dependencies).
// Compiles data-src/* into §4.2 columnar JSON + CC BY-SA 3.0 attribution header
// and enforces the <= 20 KB Brotli budget gate.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import { TEAMS } from "../data-src/teams.mjs";
import { SYNERGIES } from "../data-src/synergies.mjs";
import { MICRO_FOLIOS } from "../data-src/folios.mjs";
import { CURATED_APEX } from "../data-src/curated-apex.mjs";
import { CURATED_OWL } from "../data-src/curated-owl.mjs";
import { CURATED_OWCS } from "../data-src/curated-owcs.mjs";
import { CURATED_OWWC } from "../data-src/curated-owwc.mjs";
import { CAREER_CARDS } from "../data-src/career-cards.mjs";
import { CATALOG_I18N_EN } from "../data-src/i18n/catalog-en.mjs";
import { CATALOG_I18N_ES } from "../data-src/i18n/catalog-es.mjs";
import { FOLIOS_I18N_EN } from "../data-src/i18n/folios-en.mjs";
import { FOLIOS_I18N_ES } from "../data-src/i18n/folios-es.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "apps", "web", "public", "data");
const CATALOG_OUT = path.join(OUT_DIR, "catalog-v1.json");
const SYNERGIES_OUT = path.join(OUT_DIR, "synergies-v1.json");
const FOLIOS_OUT = path.join(OUT_DIR, "folios-v1.json");

const MAX_CATALOG_BROTLI_BYTES = 20 * 1024; // 20,480 bytes hard gate
const MAX_SIDECAR_BROTLI_BYTES = 12 * 1024; // 12,288 bytes per i18n sidecar hard gate

const REGIONS = ["KR", "NA", "EMEA", "CN", "APAC"];
const ERAS = ["APEX", "OWL", "OWCS", "OWWC"];
const ROLES = ["TANK", "DAMAGE", "SUPPORT", "FLEX"];
const EDITIONS = ["CAREER", "ORIGIN", "ROLE_STAR", "ICON", "MVP", "CHAMPION"];
const RARITIES = ["N", "R", "SR", "SSR", "UR"];
const ROLE_BITS = { TANK: 1, DAMAGE: 2, SUPPORT: 4 };

function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function makeInterner() {
  const map = new Map();
  const list = [];
  return {
    intern(key, value = key) {
      if (map.has(key)) return map.get(key);
      const idx = list.length;
      map.set(key, idx);
      list.push(value);
      return idx;
    },
    list,
    map,
  };
}

function compressBrotli(buf) {
  return zlib.brotliCompressSync(buf, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
    },
  });
}

function buildCatalogSidecar(locale, source, curatedCards, synergies) {
  if (!source || typeof source.cards !== "object" || typeof source.synergies !== "object") {
    throw new Error(`Invalid catalog i18n source for locale "${locale}"`);
  }
  const curatedIds = new Set(curatedCards.map((c) => c.id));
  for (const cid of Object.keys(source.cards)) {
    if (!curatedIds.has(cid)) {
      throw new Error(`Unknown/non-curated card id "${cid}" in catalog-i18n-${locale}`);
    }
  }
  const cards = {};
  for (const card of curatedCards) {
    const entry = source.cards[card.id];
    if (!entry) {
      throw new Error(`Missing curated card "${card.id}" in catalog-i18n-${locale}`);
    }
    const baseHonorsLen = Array.isArray(card.honors) ? card.honors.length : 0;
    const out = {};
    if (baseHonorsLen > 0) {
      if (!Array.isArray(entry.honors) || entry.honors.length !== baseHonorsLen) {
        throw new Error(
          `Honors length mismatch on "${card.id}" in catalog-i18n-${locale}: expected ${baseHonorsLen}, got ${entry.honors?.length}`
        );
      }
      out.honors = entry.honors;
    }
    if (card.scoutNote) {
      if (typeof entry.scoutNote !== "string" || entry.scoutNote.trim().length === 0) {
        throw new Error(`Missing scoutNote on "${card.id}" in catalog-i18n-${locale}`);
      }
      out.scoutNote = entry.scoutNote;
    } else if (entry.scoutNote !== undefined && entry.scoutNote !== null) {
      throw new Error(`Unexpected scoutNote on "${card.id}" in catalog-i18n-${locale}`);
    }
    cards[card.id] = out;
  }

  const synergyIds = new Set(synergies.map((s) => s.id));
  for (const sid of Object.keys(source.synergies)) {
    if (!synergyIds.has(sid)) {
      throw new Error(`Unknown synergy id "${sid}" in catalog-i18n-${locale}`);
    }
  }
  const localizedSynergies = {};
  for (const syn of synergies) {
    const entry = source.synergies[syn.id];
    if (!entry || typeof entry.name !== "string" || typeof entry.description !== "string") {
      throw new Error(`Missing/invalid synergy "${syn.id}" in catalog-i18n-${locale}`);
    }
    localizedSynergies[syn.id] = {
      name: entry.name,
      description: entry.description,
    };
  }

  return {
    schemaVersion: 1,
    locale,
    cards,
    synergies: localizedSynergies,
  };
}

function buildFoliosSidecar(locale, source, folios) {
  if (!source || typeof source.folios !== "object") {
    throw new Error(`Invalid folios i18n source for locale "${locale}"`);
  }
  const folioIds = new Set(folios.map((f) => f.id));
  for (const fid of Object.keys(source.folios)) {
    if (!folioIds.has(fid)) {
      throw new Error(`Unknown folio id "${fid}" in folios-i18n-${locale}`);
    }
  }
  const localizedFolios = {};
  for (const folio of folios) {
    const entry = source.folios[folio.id];
    if (!entry) {
      throw new Error(`Missing folio "${folio.id}" in folios-i18n-${locale}`);
    }
    if (
      typeof entry.title !== "string" ||
      typeof entry.subtitle !== "string" ||
      typeof entry.curatorEssay !== "string" ||
      !Array.isArray(entry.slotLabels) ||
      entry.slotLabels.length !== folio.cardIds.length
    ) {
      throw new Error(`Invalid/mismatched folio "${folio.id}" in folios-i18n-${locale}`);
    }
    localizedFolios[folio.id] = {
      title: entry.title,
      subtitle: entry.subtitle,
      slotLabels: entry.slotLabels,
      curatorEssay: entry.curatorEssay,
    };
  }

  return {
    schemaVersion: 1,
    locale,
    folios: localizedFolios,
  };
}

function build() {
  const curatedCards = [
    ...CURATED_APEX,
    ...CURATED_OWL,
    ...CURATED_OWCS,
    ...CURATED_OWWC,
  ];
  const allCards = [...curatedCards, ...CAREER_CARDS];

  // Validate team & synergy references during compilation
  const synergyIdSet = new Set(SYNERGIES.map((s) => s.id));
  const seenIds = new Set();

  const teamInterner = makeInterner();
  const teamColors = [];
  const heroInterner = makeInterner();
  const subRoleInterner = makeInterner();
  const synergyInterner = makeInterner();

  // Pre-intern synergies in canonical order
  for (const syn of SYNERGIES) {
    synergyInterner.intern(syn.id, syn.id);
  }

  let rows = allCards.map((card) => {
    if (seenIds.has(card.id)) {
      throw new Error(`Duplicate card id: ${card.id}`);
    }
    seenIds.add(card.id);

    const team = TEAMS[card.teamCode];
    if (!team) {
      throw new Error(`Unknown teamCode "${card.teamCode}" on card "${card.id}"`);
    }
    let teamIdx;
    if (teamInterner.map.has(card.teamCode)) {
      teamIdx = teamInterner.map.get(card.teamCode);
    } else {
      teamIdx = teamInterner.intern(card.teamCode, [team.code, team.name]);
      teamColors.push(team.colors);
    }

    const regionIdx = REGIONS.indexOf(card.region);
    if (regionIdx === -1) throw new Error(`Invalid region "${card.region}" on ${card.id}`);

    const eraIdx = ERAS.indexOf(card.era);
    if (eraIdx === -1) throw new Error(`Invalid era "${card.era}" on ${card.id}`);

    const roleIdx = ROLES.indexOf(card.primaryRole);
    if (roleIdx === -1) throw new Error(`Invalid primaryRole "${card.primaryRole}" on ${card.id}`);

    let eligibleMask = 0;
    for (const r of card.eligibleRoles) {
      if (!ROLE_BITS[r]) throw new Error(`Invalid eligibleRole "${r}" on ${card.id}`);
      eligibleMask |= ROLE_BITS[r];
    }
    if (eligibleMask === 0) throw new Error(`Empty eligibleRoles on ${card.id}`);

    const subRoleIdx = subRoleInterner.intern(card.subRole);
    const heroIdxList = card.signatureHeroes.map((h) => {
      if (!/^[a-z0-9-]+$/.test(h)) {
        throw new Error(`Invalid hero slug "${h}" on ${card.id}`);
      }
      return heroInterner.intern(h);
    });

    const synergyIdxList = (card.synergyTeamIds || []).map((sid) => {
      if (!synergyIdSet.has(sid)) {
        throw new Error(`Unknown synergyId "${sid}" on ${card.id}`);
      }
      return synergyInterner.intern(sid);
    });

    const editionIdx = EDITIONS.indexOf(card.edition);
    if (editionIdx === -1) throw new Error(`Invalid edition "${card.edition}" on ${card.id}`);

    const rarityIdx = RARITIES.indexOf(card.rarity);
    if (rarityIdx === -1) throw new Error(`Invalid rarity "${card.rarity}" on ${card.id}`);

    const ratingSourceIdx = card.ratingSource === "curated" ? 1 : 0;
    const patternSeed =
      typeof card.patternSeed === "number" ? card.patternSeed : fnv1a32(card.id) % 24;

    const row = [
      card.id,
      card.playerId,
      card.handle,
      card.country,
      regionIdx,
      eraIdx,
      card.seasonLabel,
      teamIdx,
      roleIdx,
      eligibleMask,
      subRoleIdx,
      heroIdxList,
      synergyIdxList,
      editionIdx,
      rarityIdx,
      card.ovr,
      card.stats,
      ratingSourceIdx,
      patternSeed,
      card.liquipediaSlug,
    ];

    // Keep realName/honors/scoutNote on curated cards; omit optional realName on algorithmic CAREER rows for <= 20 KB Brotli
    const realName = card.ratingSource === "curated" ? (card.realName ?? null) : null;
    const honors = card.honors && card.honors.length > 0 ? card.honors : null;
    const scoutNote = card.scoutNote ?? null;

    if (scoutNote !== null) {
      row.push(realName, honors, scoutNote);
    } else if (honors !== null) {
      row.push(realName, honors);
    } else if (realName !== null) {
      row.push(realName);
    }

    return row;
  });

  // Sort deterministically by (era, region, teamIdx, rarity desc, id) for optimal Brotli LZ77 grouping
  rows.sort(
    (a, b) =>
      a[5] - b[5] ||
      a[4] - b[4] ||
      a[7] - b[7] ||
      b[14] - a[14] ||
      String(a[0]).localeCompare(String(b[0]))
  );

  const attribution = {
    source: "Liquipedia Overwatch Wiki",
    sourceUrl: "https://liquipedia.net/overwatch/Main_Page",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    notes:
      "Factual career and tournament metadata adapted from Liquipedia Overwatch Wiki under CC BY-SA 3.0. Ratings, procedural geometric visuals, and Chinese scout notes are original works. Unofficial fan portfolio project not affiliated with Blizzard Entertainment or any esports organization.",
  };

  const catalogPayload = {
    schemaVersion: 1,
    generatedAt: "2026-12-06",
    license: "CC BY-SA 3.0",
    attribution,
    dicts: {
      teams: teamInterner.list,
      teamColors,
      heroes: heroInterner.list,
      subRoles: subRoleInterner.list,
      synergyTeams: synergyInterner.list,
    },
    cols: [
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
    ],
    rows,
    synergies: SYNERGIES,
  };

  const synergiesPayload = {
    schemaVersion: 1,
    generatedAt: "2026-12-06",
    license: "CC BY-SA 3.0",
    attribution,
    synergies: SYNERGIES,
  };

  // Validate and compile independent lazy-loaded Micro-Folios shard (0 bytes added to catalog-v1.json)
  const seenFolioIds = new Set();
  for (const folio of MICRO_FOLIOS) {
    if (seenFolioIds.has(folio.id)) {
      throw new Error(`Duplicate folio id: ${folio.id}`);
    }
    seenFolioIds.add(folio.id);
    if (!Array.isArray(folio.cardIds) || folio.cardIds.length < 3 || folio.cardIds.length > 5) {
      throw new Error(`Folio "${folio.id}" must have 3-5 cardIds`);
    }
    if (!Array.isArray(folio.slotLabels) || folio.slotLabels.length !== folio.cardIds.length) {
      throw new Error(`Folio "${folio.id}" slotLabels length mismatch`);
    }
    for (const cid of folio.cardIds) {
      if (!seenIds.has(cid)) {
        throw new Error(`Broken folio card reference: "${folio.id}" -> "${cid}"`);
      }
    }
  }

  const foliosPayload = {
    schemaVersion: 1,
    generatedAt: "2026-12-07",
    license: "CC BY-SA 3.0",
    folios: MICRO_FOLIOS,
  };

  const catalogJson = JSON.stringify(catalogPayload);
  const synergiesJson = JSON.stringify(synergiesPayload);
  const foliosJson = JSON.stringify(foliosPayload);

  const catalogBuf = Buffer.from(catalogJson, "utf8");
  const catalogBrotli = compressBrotli(catalogBuf);
  const catalogGzip = zlib.gzipSync(catalogBuf, { level: 9 });

  const synergiesBuf = Buffer.from(synergiesJson, "utf8");
  const synergiesBrotli = compressBrotli(synergiesBuf);

  const foliosBuf = Buffer.from(foliosJson, "utf8");
  const foliosBrotli = compressBrotli(foliosBuf);

  if (catalogBrotli.length > MAX_CATALOG_BROTLI_BYTES) {
    throw new Error(
      `[BUDGET EXCEEDED] catalog-v1.json Brotli size ${catalogBrotli.length} B > limit ${MAX_CATALOG_BROTLI_BYTES} B (20 KB)`
    );
  }

  // Compile & budget-check i18n sidecars (en / es)
  const sidecars = [
    {
      filename: "catalog-i18n-en-v1.json",
      payload: buildCatalogSidecar("en", CATALOG_I18N_EN, curatedCards, SYNERGIES),
    },
    {
      filename: "catalog-i18n-es-v1.json",
      payload: buildCatalogSidecar("es", CATALOG_I18N_ES, curatedCards, SYNERGIES),
    },
    {
      filename: "folios-i18n-en-v1.json",
      payload: buildFoliosSidecar("en", FOLIOS_I18N_EN, MICRO_FOLIOS),
    },
    {
      filename: "folios-i18n-es-v1.json",
      payload: buildFoliosSidecar("es", FOLIOS_I18N_ES, MICRO_FOLIOS),
    },
  ].map((item) => {
    const json = JSON.stringify(item.payload);
    const buf = Buffer.from(json, "utf8");
    const brotli = compressBrotli(buf);
    if (brotli.length > MAX_SIDECAR_BROTLI_BYTES) {
      throw new Error(
        `[BUDGET EXCEEDED] ${item.filename} Brotli size ${brotli.length} B > limit ${MAX_SIDECAR_BROTLI_BYTES} B (12 KB)`
      );
    }
    return { ...item, json, rawBytes: buf.length, brotliBytes: brotli.length };
  });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(CATALOG_OUT, catalogJson, "utf8");
  fs.writeFileSync(SYNERGIES_OUT, synergiesJson, "utf8");
  fs.writeFileSync(FOLIOS_OUT, foliosJson, "utf8");
  for (const sc of sidecars) {
    fs.writeFileSync(path.join(OUT_DIR, sc.filename), sc.json, "utf8");
  }

  console.log(`[build-catalog] OK`);
  console.log(`  Cards: ${rows.length} | Synergies: ${SYNERGIES.length} | Folios: ${MICRO_FOLIOS.length} | Teams: ${teamInterner.list.length} | Heroes: ${heroInterner.list.length}`);
  console.log(
    `  catalog-v1.json          raw=${catalogBuf.length} B (${(catalogBuf.length / 1024).toFixed(2)} KB) | gzip=${catalogGzip.length} B | brotli=${catalogBrotli.length} B (${(catalogBrotli.length / 1024).toFixed(2)} KB <= 20.00 KB)`
  );
  console.log(
    `  synergies-v1.json        raw=${synergiesBuf.length} B (${(synergiesBuf.length / 1024).toFixed(2)} KB) | brotli=${synergiesBrotli.length} B (${(synergiesBrotli.length / 1024).toFixed(2)} KB)`
  );
  console.log(
    `  folios-v1.json           raw=${foliosBuf.length} B (${(foliosBuf.length / 1024).toFixed(2)} KB) | brotli=${foliosBrotli.length} B (${(foliosBrotli.length / 1024).toFixed(2)} KB)`
  );
  for (const sc of sidecars) {
    console.log(
      `  ${sc.filename.padEnd(24)} raw=${sc.rawBytes} B (${(sc.rawBytes / 1024).toFixed(2)} KB) | brotli=${sc.brotliBytes} B (${(sc.brotliBytes / 1024).toFixed(2)} KB <= 12.00 KB)`
    );
  }
}

build();
