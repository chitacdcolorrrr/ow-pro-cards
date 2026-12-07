import {
  CARD_EDITIONS,
  CONCRETE_ROLES,
  ERAS,
  RARITIES,
  RARITY_ORDER,
  RATING_SOURCES,
  REGIONS,
  ROLE_BITMASK,
  ROLES,
  type CardEdition,
  type CatalogAttribution,
  type ColumnarCatalogV1,
  type ConcreteRole,
  type Era,
  type PackFilter,
  type PlayerCard,
  type Rarity,
  type RatingSource,
  type Region,
  type Role,
  type StatsTuple,
  type SynergyBond,
  type UrPoolPolicy,
} from "./types.js";

export const COLUMNAR_CORE_COLS = [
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
] as const;

export const DEFAULT_CATALOG_ATTRIBUTION: CatalogAttribution = {
  source: "Liquipedia Overwatch Wiki",
  sourceUrl: "https://liquipedia.net/overwatch/",
  license: "CC BY-SA 3.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
  notes:
    "Player career facts derived from Liquipedia Overwatch Wiki (CC BY-SA 3.0); ratings and Chinese scout notes are original.",
};

export interface DecodedCatalog {
  schemaVersion: 1;
  license: string;
  attribution: CatalogAttribution;
  cards: PlayerCard[];
  synergies: SynergyBond[];
}

export interface CatalogIndex {
  cards: readonly PlayerCard[];
  synergies: readonly SynergyBond[];
  cardById: ReadonlyMap<string, PlayerCard>;
  cardsByPlayerId: ReadonlyMap<string, readonly PlayerCard[]>;
  cardsByRarity: Readonly<Record<Rarity, readonly PlayerCard[]>>;
  synergyById: ReadonlyMap<string, SynergyBond>;
  license: string;
  attribution: CatalogAttribution;
}

/**
 * Single Source of Truth role-matching predicate.
 * Used identically by pack filters, binder filters, trophies, and Dream Roster validation.
 */
export function matchesRole(card: Pick<PlayerCard, "eligibleRoles">, role: ConcreteRole): boolean {
  return card.eligibleRoles.includes(role);
}

/** Encode eligibleRoles array to 3-bit integer mask (TANK=1, DAMAGE=2, SUPPORT=4). */
export function encodeEligibleRoleMask(roles: readonly ConcreteRole[]): number {
  let mask = 0;
  for (const r of roles) {
    mask |= ROLE_BITMASK[r];
  }
  return mask;
}

/** Decode 3-bit integer mask back into ConcreteRole[]. */
export function decodeEligibleRoleMask(mask: number): ConcreteRole[] {
  const out: ConcreteRole[] = [];
  for (const r of CONCRETE_ROLES) {
    if ((mask & ROLE_BITMASK[r]) !== 0) {
      out.push(r);
    }
  }
  return out;
}

/**
 * Three-tier UR pool depth policy (ARCHITECTURE_PLAN §2.2 / §4.2):
 * - >= 8 real URs in filtered pool -> "full"
 * - 3..7 real URs in filtered pool -> "fifty_fifty_standard" (50% theme UR / 50% standard catalog UR)
 * - < 3 real URs in filtered pool  -> "cap_ssr" (hide UR, reallocate UR weight to SSR, freeze urPity)
 */
export function computeUrPoolPolicy(urCountInPool: number): UrPoolPolicy {
  if (urCountInPool >= 8) return "full";
  if (urCountInPool >= 3) return "fifty_fifty_standard";
  return "cap_ssr";
}

/** Count cards by rarity for any card list. */
export function countCardsByRarity(cards: readonly PlayerCard[]): Record<Rarity, number> {
  const counts: Record<Rarity, number> = {
    N: 0,
    R: 0,
    SR: 0,
    SSR: 0,
    UR: 0,
  };
  for (const card of cards) {
    counts[card.rarity] += 1;
  }
  return counts;
}

/** Filter cards using declarative PackFilter (role uses matchesRole SSOT). */
export function filterCards(
  cards: readonly PlayerCard[],
  filter: PackFilter,
): PlayerCard[] {
  const minRarityOrder =
    filter.minRarity !== undefined ? RARITY_ORDER[filter.minRarity] : -1;
  const editionSet =
    filter.editions && filter.editions.length > 0
      ? new Set(filter.editions)
      : null;

  return cards.filter((card) => {
    if (filter.region !== undefined && card.region !== filter.region) {
      return false;
    }
    if (filter.era !== undefined && card.era !== filter.era) {
      return false;
    }
    if (filter.role !== undefined && !matchesRole(card, filter.role)) {
      return false;
    }
    if (minRarityOrder >= 0 && RARITY_ORDER[card.rarity] < minRarityOrder) {
      return false;
    }
    if (editionSet !== null && !editionSet.has(card.edition)) {
      return false;
    }
    return true;
  });
}

function decodeEnumValue<T extends string>(
  raw: unknown,
  table: readonly T[],
  fieldName: string,
): T {
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw < table.length) {
    return table[raw]!;
  }
  if (typeof raw === "string" && (table as readonly string[]).includes(raw)) {
    return raw as T;
  }
  throw new Error(`Invalid enum value for ${fieldName}: ${String(raw)}`);
}

function internIndex<T>(
  map: Map<string, number>,
  list: T[],
  key: string,
  value: T,
): number {
  const existing = map.get(key);
  if (existing !== undefined) return existing;
  const idx = list.length;
  map.set(key, idx);
  list.push(value);
  return idx;
}

export interface EncodeCatalogOptions {
  license?: string;
  attribution?: CatalogAttribution;
  synergies?: readonly SynergyBond[];
  includeDetails?: boolean;
}

/**
 * Encode PlayerCard[] into compact ColumnarCatalogV1 wire format (schemaVersion = 1).
 */
export function encodeColumnarCatalog(
  cards: readonly PlayerCard[],
  options: EncodeCatalogOptions = {},
): ColumnarCatalogV1 {
  const includeDetails = options.includeDetails ?? true;

  const teamMap = new Map<string, number>();
  const teams: Array<[string, string]> = [];
  const teamColors: Array<[string, string]> = [];

  const heroMap = new Map<string, number>();
  const heroes: string[] = [];

  const subRoleMap = new Map<string, number>();
  const subRoles: string[] = [];

  const synergyTeamMap = new Map<string, number>();
  const synergyTeams: string[] = [];

  const cols: string[] = includeDetails
    ? [...COLUMNAR_CORE_COLS]
    : COLUMNAR_CORE_COLS.slice(0, 20);

  const rows: unknown[][] = [];

  for (const card of cards) {
    const teamKey = `${card.teamCode}\u0000${card.teamName}\u0000${card.teamColors[0]}\u0000${card.teamColors[1]}`;
    let teamIdx = teamMap.get(teamKey);
    if (teamIdx === undefined) {
      teamIdx = teams.length;
      teamMap.set(teamKey, teamIdx);
      teams.push([card.teamCode, card.teamName]);
      teamColors.push([card.teamColors[0], card.teamColors[1]]);
    }

    const subRoleIdx = internIndex(subRoleMap, subRoles, card.subRole, card.subRole);
    const heroIdxList = card.signatureHeroes.map((h) =>
      internIndex(heroMap, heroes, h, h),
    );
    const synergyIdxList = card.synergyTeamIds.map((s) =>
      internIndex(synergyTeamMap, synergyTeams, s, s),
    );

    const row: unknown[] = [
      card.id,
      card.playerId,
      card.handle,
      card.country,
      REGIONS.indexOf(card.region),
      ERAS.indexOf(card.era),
      card.seasonLabel,
      teamIdx,
      ROLES.indexOf(card.primaryRole),
      encodeEligibleRoleMask(card.eligibleRoles),
      subRoleIdx,
      heroIdxList,
      synergyIdxList,
      CARD_EDITIONS.indexOf(card.edition),
      RARITIES.indexOf(card.rarity),
      card.ovr,
      [...card.stats],
      RATING_SOURCES.indexOf(card.ratingSource),
      card.patternSeed,
      card.liquipediaSlug,
    ];

    if (includeDetails) {
      row.push(
        card.realName ?? null,
        card.honors && card.honors.length > 0 ? [...card.honors] : null,
        card.scoutNote ?? null,
      );
    }

    rows.push(row);
  }

  return {
    schemaVersion: 1,
    license: options.license ?? "CC BY-SA 3.0",
    attribution: options.attribution ?? DEFAULT_CATALOG_ATTRIBUTION,
    dicts: {
      teams,
      teamColors,
      heroes,
      subRoles,
      synergyTeams,
    },
    cols,
    rows,
    ...(options.synergies ? { synergies: [...options.synergies] } : {}),
  };
}

/**
 * Decode ColumnarCatalogV1 JSON (schemaVersion = 1) back into normalized PlayerCard[] and SynergyBond[].
 */
export function decodeColumnarCatalog(wire: ColumnarCatalogV1): DecodedCatalog {
  if (!wire || wire.schemaVersion !== 1) {
    throw new Error(
      `Unsupported catalog schemaVersion: ${String((wire as { schemaVersion?: unknown })?.schemaVersion)}`,
    );
  }
  if (!Array.isArray(wire.cols) || !Array.isArray(wire.rows) || !wire.dicts) {
    throw new Error("Invalid ColumnarCatalogV1 structure: missing cols, rows, or dicts");
  }

  const colIdx = new Map<string, number>();
  wire.cols.forEach((col, i) => colIdx.set(col, i));

  const getCol = (row: unknown[], name: string, altName?: string): unknown => {
    const idx = colIdx.get(name) ?? (altName ? colIdx.get(altName) : undefined);
    return idx !== undefined ? row[idx] : undefined;
  };

  const cards: PlayerCard[] = [];

  for (let rowIndex = 0; rowIndex < wire.rows.length; rowIndex++) {
    const row = wire.rows[rowIndex]!;
    if (!Array.isArray(row)) {
      throw new Error(`Invalid row at index ${rowIndex}`);
    }

    const id = String(getCol(row, "id") ?? "");
    const playerId = String(getCol(row, "playerId") ?? "");
    const handle = String(getCol(row, "handle") ?? "");
    if (!id || !playerId || !handle) {
      throw new Error(`Row ${rowIndex} missing required identity fields (id/playerId/handle)`);
    }

    const country = String(getCol(row, "country") ?? "");
    const region = decodeEnumValue<Region>(getCol(row, "region"), REGIONS, "region");
    const era = decodeEnumValue<Era>(getCol(row, "era"), ERAS, "era");
    const seasonLabel = String(getCol(row, "seasonLabel") ?? "");

    const teamIdxRaw = Number(getCol(row, "teamIdx"));
    const teamEntry = wire.dicts.teams[teamIdxRaw];
    const teamColorEntry = wire.dicts.teamColors[teamIdxRaw];
    if (!teamEntry || !teamColorEntry) {
      throw new Error(`Row ${rowIndex} (${id}) has out-of-range teamIdx: ${teamIdxRaw}`);
    }

    const primaryRole = decodeEnumValue<Role>(
      getCol(row, "primaryRole"),
      ROLES,
      "primaryRole",
    );
    const eligibleMask = Number(getCol(row, "eligibleMask"));
    const eligibleRoles = decodeEligibleRoleMask(eligibleMask);
    if (eligibleRoles.length === 0) {
      throw new Error(`Row ${rowIndex} (${id}) has empty eligibleRoles mask: ${eligibleMask}`);
    }

    const subRoleIdx = Number(getCol(row, "subRoleIdx"));
    const subRole = wire.dicts.subRoles[subRoleIdx];
    if (subRole === undefined) {
      throw new Error(`Row ${rowIndex} (${id}) has out-of-range subRoleIdx: ${subRoleIdx}`);
    }

    const heroIdxRaw = getCol(row, "heroIdxList", "signatureHeroIdxList");
    const signatureHeroes = Array.isArray(heroIdxRaw)
      ? heroIdxRaw.map((idx) => {
          const hero = wire.dicts.heroes[Number(idx)];
          if (hero === undefined) {
            throw new Error(`Row ${rowIndex} (${id}) has invalid hero index: ${String(idx)}`);
          }
          return hero;
        })
      : [];

    const synergyIdxRaw = getCol(row, "synergyIdxList");
    const synergyTeamIds = Array.isArray(synergyIdxRaw)
      ? synergyIdxRaw.map((idx) => {
          const syn = wire.dicts.synergyTeams[Number(idx)];
          if (syn === undefined) {
            throw new Error(`Row ${rowIndex} (${id}) has invalid synergy index: ${String(idx)}`);
          }
          return syn;
        })
      : [];

    const edition = decodeEnumValue<CardEdition>(
      getCol(row, "edition"),
      CARD_EDITIONS,
      "edition",
    );
    const rarity = decodeEnumValue<Rarity>(getCol(row, "rarity"), RARITIES, "rarity");
    const ovr = Number(getCol(row, "ovr"));

    const statsRaw = getCol(row, "stats6", "stats");
    if (!Array.isArray(statsRaw) || statsRaw.length !== 6) {
      throw new Error(`Row ${rowIndex} (${id}) has invalid stats6 tuple`);
    }
    const stats: StatsTuple = [
      Number(statsRaw[0]),
      Number(statsRaw[1]),
      Number(statsRaw[2]),
      Number(statsRaw[3]),
      Number(statsRaw[4]),
      Number(statsRaw[5]),
    ];

    const ratingSource = decodeEnumValue<RatingSource>(
      getCol(row, "ratingSource"),
      RATING_SOURCES,
      "ratingSource",
    );
    const patternSeed = Number(getCol(row, "patternSeed"));
    const liquipediaSlug = String(getCol(row, "liquipediaSlug") ?? "");

    const realNameRaw = getCol(row, "realName");
    const honorsRaw = getCol(row, "honors");
    const scoutNoteRaw = getCol(row, "scoutNote");

    const card: PlayerCard = {
      id,
      playerId,
      handle,
      country,
      region,
      era,
      seasonLabel,
      teamCode: teamEntry[0],
      teamName: teamEntry[1],
      teamColors: [teamColorEntry[0], teamColorEntry[1]],
      primaryRole,
      eligibleRoles,
      subRole,
      signatureHeroes,
      synergyTeamIds,
      edition,
      rarity,
      ovr,
      stats,
      ratingSource,
      patternSeed,
      liquipediaSlug,
    };

    if (typeof realNameRaw === "string" && realNameRaw.length > 0) {
      card.realName = realNameRaw;
    }
    if (Array.isArray(honorsRaw) && honorsRaw.length > 0) {
      card.honors = honorsRaw.map((h) => String(h));
    }
    if (typeof scoutNoteRaw === "string" && scoutNoteRaw.length > 0) {
      card.scoutNote = scoutNoteRaw;
    }

    cards.push(card);
  }

  return {
    schemaVersion: 1,
    license: wire.license ?? "CC BY-SA 3.0",
    attribution: wire.attribution ?? DEFAULT_CATALOG_ATTRIBUTION,
    cards,
    synergies: Array.isArray(wire.synergies) ? [...wire.synergies] : [],
  };
}

/** Build O(1) lookup indexes over decoded cards and synergy bonds. */
export function buildCatalogIndex(
  cards: readonly PlayerCard[],
  synergies: readonly SynergyBond[] = [],
  meta?: { license?: string; attribution?: CatalogAttribution },
): CatalogIndex {
  const cardById = new Map<string, PlayerCard>();
  const cardsByPlayerId = new Map<string, PlayerCard[]>();
  const cardsByRarity: Record<Rarity, PlayerCard[]> = {
    N: [],
    R: [],
    SR: [],
    SSR: [],
    UR: [],
  };

  for (const card of cards) {
    if (cardById.has(card.id)) {
      throw new Error(`Duplicate card.id detected in catalog: ${card.id}`);
    }
    cardById.set(card.id, card);
    cardsByRarity[card.rarity].push(card);

    const bucket = cardsByPlayerId.get(card.playerId);
    if (bucket) {
      bucket.push(card);
    } else {
      cardsByPlayerId.set(card.playerId, [card]);
    }
  }

  const synergyById = new Map<string, SynergyBond>();
  for (const bond of synergies) {
    synergyById.set(bond.id, bond);
  }

  return {
    cards,
    synergies,
    cardById,
    cardsByPlayerId,
    cardsByRarity,
    synergyById,
    license: meta?.license ?? "CC BY-SA 3.0",
    attribution: meta?.attribution ?? DEFAULT_CATALOG_ATTRIBUTION,
  };
}
