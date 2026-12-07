import {
  buildCatalogIndex,
  type CatalogIndex,
} from "../src/catalog.js";
import type {
  CardEdition,
  ConcreteRole,
  Era,
  PlayerCard,
  Rarity,
  Region,
  Role,
  SynergyBond,
} from "../src/types.js";

/**
 * Realistic 340-card / 34-UR synthetic catalog mirroring Phase 1 MVP proportions:
 * - 4 eras: APEX, OWL, OWCS, OWWC
 * - 5 regions with deliberate UR depth distribution testing all 3 urPoolPolicies:
 *   - KR: 14 URs -> "full" (>=8)
 *   - NA:  8 URs -> "full" (>=8)
 *   - EMEA: 6 URs -> "fifty_fifty_standard" (3..7)
 *   - CN:  4 URs -> "fifty_fifty_standard" (3..7)
 *   - APAC: 2 URs -> "cap_ssr" (<3)
 * - 3 concrete roles + FLEX players with multiple eligibleRoles
 */
export function createTestCatalog(): CatalogIndex {
  const cards: PlayerCard[] = [];

  const regionSpec: Array<{
    region: Region;
    country: string;
    teamCode: string;
    teamName: string;
    colors: [string, string];
    counts: Record<Rarity, number>;
  }> = [
    {
      region: "KR",
      country: "KR",
      teamCode: "CR",
      teamName: "Crazy Raccoon",
      colors: ["#C8102E", "#181B20"],
      counts: { UR: 14, SSR: 20, SR: 26, R: 32, N: 38 },
    },
    {
      region: "NA",
      country: "US",
      teamCode: "SFS",
      teamName: "San Francisco Shock",
      colors: ["#FC4C02", "#111827"],
      counts: { UR: 8, SSR: 12, SR: 14, R: 18, N: 20 },
    },
    {
      region: "EMEA",
      country: "SA",
      teamCode: "TM",
      teamName: "Twisted Minds",
      colors: ["#10B981", "#0F172A"],
      counts: { UR: 6, SSR: 10, SR: 12, R: 16, N: 18 },
    },
    {
      region: "CN",
      country: "CN",
      teamCode: "SHD",
      teamName: "Shanghai Dragons",
      colors: ["#D90429", "#F59E0B"],
      counts: { UR: 4, SSR: 8, SR: 10, R: 12, N: 14 },
    },
    {
      region: "APAC",
      country: "JP",
      teamCode: "VAR",
      teamName: "Varrel",
      colors: ["#2563EB", "#1E293B"],
      counts: { UR: 2, SSR: 5, SR: 7, R: 7, N: 7 },
    },
  ];

  const eras: Era[] = ["APEX", "OWL", "OWCS", "OWWC"];
  const concreteRoles: ConcreteRole[] = ["TANK", "DAMAGE", "SUPPORT"];
  const subRolesByRole: Record<ConcreteRole, string[]> = {
    TANK: ["Main Tank", "Off Tank"],
    DAMAGE: ["Hitscan", "Flex DPS"],
    SUPPORT: ["Main Support", "Flex Support"],
  };
  const heroesByRole: Record<ConcreteRole, string[]> = {
    TANK: ["winston", "dva", "sigma"],
    DAMAGE: ["tracer", "sojourn", "genji"],
    SUPPORT: ["ana", "lucio", "kiriko"],
  };
  const rarityOvrBase: Record<Rarity, number> = {
    N: 62,
    R: 72,
    SR: 81,
    SSR: 88,
    UR: 95,
  };
  const rarityEdition: Record<Rarity, CardEdition> = {
    N: "CAREER",
    R: "CAREER",
    SR: "ROLE_STAR",
    SSR: "ICON",
    UR: "CHAMPION",
  };

  let seq = 0;
  for (const spec of regionSpec) {
    const rarities: Rarity[] = ["UR", "SSR", "SR", "R", "N"];
    for (const rarity of rarities) {
      const count = spec.counts[rarity];
      for (let i = 0; i < count; i++) {
        seq += 1;
        const era = eras[seq % eras.length]!;
        const baseRole = concreteRoles[seq % 3]!;
        const isFlex = seq % 7 === 0;
        const primaryRole: Role = isFlex ? "FLEX" : baseRole;
        const eligibleRoles: ConcreteRole[] = isFlex
          ? concreteRoles.filter(
              (r) => r === baseRole || r === concreteRoles[(seq + 1) % 3]!,
            )
          : [baseRole];
        const subRole = isFlex
          ? "Hyperflex"
          : subRolesByRole[baseRole][i % 2]!;
        const ovr = Math.min(
          rarity === "UR" ? 99 : rarityEdition[rarity] === "CAREER" ? 92 : 93,
          rarityOvrBase[rarity] + (seq % 5),
        );
        const sBase = Math.max(40, ovr - 4);
        const stats: [number, number, number, number, number, number] = [
          Math.min(99, sBase + ((seq + 1) % 7)),
          Math.min(99, sBase + ((seq + 2) % 7)),
          Math.min(99, sBase + ((seq + 3) % 7)),
          Math.min(99, sBase + ((seq + 4) % 7)),
          Math.min(99, sBase + ((seq + 5) % 7)),
          Math.min(99, sBase + ((seq + 6) % 7)),
        ];

        const playerId = `${spec.region.toLowerCase()}_p_${rarity.toLowerCase()}_${i + 1}`;
        const id = `${playerId}@${era.toLowerCase()}`;
        const synergyTeamIds =
          spec.region === "KR" && rarity === "UR" && i < 6
            ? ["cr-2024-2025-dynasty"]
            : spec.region === "CN" && i < 5
              ? ["cn-owwc-core"]
              : [];

        cards.push({
          id,
          playerId,
          handle: `${spec.region}_${rarity}_${i + 1}`,
          ...(rarity === "UR" ? { realName: `Pro Player ${seq}` } : {}),
          country: spec.country,
          region: spec.region,
          era,
          seasonLabel: `${era} 2025`,
          teamCode: spec.teamCode,
          teamName: spec.teamName,
          teamColors: spec.colors,
          primaryRole,
          eligibleRoles,
          subRole,
          signatureHeroes: heroesByRole[baseRole].slice(0, 2),
          synergyTeamIds,
          edition: rarityEdition[rarity],
          rarity,
          ovr,
          stats,
          ratingSource: rarity === "UR" || rarity === "SSR" ? "curated" : "algorithmic",
          patternSeed: seq % 24,
          ...(rarity === "UR"
            ? {
                honors: [`${era} Champion`],
                scoutNote: `精编传奇考据评语 #${seq}`,
              }
            : {}),
          liquipediaSlug: `${spec.region}_${rarity}_${i + 1}`,
        });
      }
    }
  }

  // Add a second-era duplicate playerId card to test Dream Roster clone prevention
  const properLike = cards.find((c) => c.playerId === "kr_p_ur_1")!;
  cards.push({
    ...properLike,
    id: "kr_p_ur_1@owl-alt",
    era: "OWL",
    seasonLabel: "2022 OWL MVP",
    edition: "MVP",
    rarity: "SSR",
    ovr: 92,
  });

  const synergies: SynergyBond[] = [
    {
      id: "cr-2024-2025-dynasty",
      name: "Crazy Raccoon 2024–2025 三冠王朝",
      era: "OWCS",
      region: "KR",
      kind: "dynasty",
      minMembers: 3,
      playerIds: [
        "kr_p_ur_1",
        "kr_p_ur_2",
        "kr_p_ur_3",
        "kr_p_ur_4",
        "kr_p_ur_5",
        "kr_p_ur_6",
      ],
      description: "2024 Dallas & EWC + 2025 Hangzhou 三冠核心班底。",
      badgeCode: "CR25",
      colors: ["#C8102E", "#181B20"],
    },
    {
      id: "cn-owwc-core",
      name: "中国国家队三亚脊梁",
      era: "OWWC",
      region: "CN",
      kind: "national",
      minMembers: 3,
      playerIds: [
        "cn_p_ur_1",
        "cn_p_ur_2",
        "cn_p_ur_3",
        "cn_p_ur_4",
        "cn_p_ssr_1",
      ],
      description: "2018/2019/2023 三届世界杯亚军传奇核心。",
      badgeCode: "CNWC",
      colors: ["#D90429", "#F59E0B"],
    },
  ];

  return buildCatalogIndex(cards, synergies);
}
