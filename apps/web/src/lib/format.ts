import {
  normalizeNationalChemistryCode,
  type CardEdition,
  type CraftRecipeId,
  type DreamRosterSlotKey,
  type Era,
  type NostalgiaCoachBrief,
  type PersonalImprintTag,
  type Rarity,
  type Region,
  type Role,
  type RosterChemistryReaction,
  type StatKey,
  type SupplyShelfSemanticHint,
  type UltSetFitTag,
  type UrPoolPolicy,
} from "@ow-pro-cards/core";
import { i18n } from "./i18n/index.svelte.js";
import type {
  HeroSlug,
  Locale,
  NationalTeamCode,
  PackLocaleCopy,
  SubRoleKey,
  TrophyId,
} from "./i18n/types.js";

const liveMap = <K extends string, V>(fn: (k: K) => V): Readonly<Record<K, V>> =>
  new Proxy({} as Readonly<Record<K, V>>, {
    get: (_, k) => (typeof k === "string" ? fn(k as K) : undefined),
  });

// ============================================================================
// Rarity Visual & Timing Spec (Reactive Localized Label)
// ============================================================================

export interface RarityMetaEntry {
  readonly label: string;
  readonly emblem: string;
  readonly textColor: string;
  readonly badgeBg: string;
  readonly borderColor: string;
  readonly patternOpacity: number;
  readonly isPrismatic?: boolean;
  readonly anticipationMs: number;
  readonly silenceMs: number;
}

type RarityTuple = readonly [string, string, string, string, number, number, number, boolean?];

const RARITY_TUPLES: Readonly<Record<Rarity, RarityTuple>> = {
  N: ["○", "#4F5864", "#E5E7EB", "#6B7280", 0.08, 220, 0],
  R: ["═", "#0369A1", "#E0F2FE", "#0284C7", 0.11, 340, 0],
  SR: ["◆", "#6B21A8", "#F3E8FF", "#7E22CE", 0.14, 680, 80],
  SSR: ["✦", "#7C3A00", "#FEF3C7", "#B45309", 0.18, 1150, 110],
  UR: [
    "❖",
    "#0F172A",
    "linear-gradient(125deg, #CFFAFE 0%, #FEF3C7 48%, #FAE8FF 100%)",
    "#0F172A",
    0.22,
    1650,
    150,
    true,
  ],
};

export function getRarityLabel(rarity: Rarity): string {
  return i18n.ready ? i18n.m.domain.rarities[rarity] : rarity;
}

export function getRarityMeta(rarity: Rarity): RarityMetaEntry {
  const [emblem, textColor, badgeBg, borderColor, patternOpacity, anticipationMs, silenceMs, isPrismatic] =
    RARITY_TUPLES[rarity];
  return {
    label: getRarityLabel(rarity),
    emblem,
    textColor,
    badgeBg,
    borderColor,
    patternOpacity,
    anticipationMs,
    silenceMs,
    ...(isPrismatic ? { isPrismatic } : {}),
  };
}

export const RARITY_META: Readonly<Record<Rarity, RarityMetaEntry>> =
  /* @__PURE__ */ liveMap(getRarityMeta);

// ============================================================================
// Pack Visual & Localized Metadata (Zero Hardcoded Mid-Word Slicing)
// ============================================================================

export interface PackVisualSpec {
  accent: string;
  foilTint: string;
  seriesCode: string;
  shortTag: string;
  shelfCode: string;
  dockLabel: string;
  foilHero: string;
  foilShort: string;
  name: string;
  description: string;
}

const PACK_ACCENTS: Readonly<Record<string, readonly [string, number]>> = {
  "ow-core": ["#F06A00", 0.12],
  "ow-elite": ["#F59E0B", 0.18],
  "region-kr": ["#38BDF8", 0.14],
  "region-na": ["#FB7185", 0.14],
  "region-emea": ["#A78BFA", 0.14],
  "region-cn": ["#F87171", 0.16],
  "region-apac": ["#2DD4BF", 0.14],
  "role-tank": ["#60A5FA", 0.14],
  "role-damage": ["#FB923C", 0.15],
  "role-support": ["#34D399", 0.14],
  "era-apex": ["#FBBF24", 0.14],
  "era-owl": ["#F59E0B", 0.14],
  "era-owcs": ["#2DD4BF", 0.14],
  "era-owwc": ["#38BDF8", 0.14],
  "era-apex-owl": ["#FBBF24", 0.14],
};

const FALLBACK_PACK: PackLocaleCopy = {
  name: "Core",
  description: "",
  dockLabel: "Core",
  foilHero: "CORE",
  foilShort: "CORE",
  seriesCode: "S01 · CORE",
  shortTag: "CORE",
  shelfCode: "CORE",
};

function getPackCopy(packId: string): PackLocaleCopy | undefined {
  return i18n.ready
    ? (i18n.m.domain.packs as Record<string, PackLocaleCopy | undefined>)[packId]
    : undefined;
}

export function getPackVisualMeta(packId: string): PackVisualSpec {
  const [accent, alpha] = PACK_ACCENTS[packId] ?? PACK_ACCENTS["ow-core"]!;
  const rgb = parseHexRgb(accent)!;
  const copy = getPackCopy(packId) ?? getPackCopy("ow-core") ?? { ...FALLBACK_PACK, name: packId };
  return { accent, foilTint: `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`, ...copy };
}

export function getPackName(packId: string, fallback?: string): string {
  return getPackCopy(packId)?.name ?? fallback ?? packId;
}

export function getPackDescription(packId: string, fallback = ""): string {
  return getPackCopy(packId)?.description ?? fallback;
}

export function getPackDockLabel(packId: string, fallback?: string): string {
  return getPackCopy(packId)?.dockLabel ?? fallback ?? packId;
}

/** Reactive pack visual lookup (tree-shaken unless imported). */
export const PACK_VISUAL_META: Readonly<Record<string, PackVisualSpec>> =
  /* @__PURE__ */ liveMap(getPackVisualMeta);

// ============================================================================
// Domain Label Helpers (Roles, Sub-Roles, Eras, Regions, Editions, Stats, UR Policy)
// ============================================================================

export function formatRoleBadge(role: Role): string {
  return i18n.ready ? i18n.m.domain.roles[role].badge : role;
}

export function formatRoleFull(role: Role): string {
  return i18n.ready ? i18n.m.domain.roles[role].full : role;
}

export const ROLE_LABELS: Readonly<Record<Role, string>> =
  /* @__PURE__ */ liveMap(formatRoleFull);

export function formatSubRole(subRole: string, short = false): string {
  const entry = i18n.ready
    ? (i18n.m.domain.subRoles as Record<string, { full: string; short: string } | undefined>)[
        subRole as SubRoleKey
      ]
    : undefined;
  return entry ? (short ? entry.short : entry.full) : subRole;
}

export function getEraLabel(era: Era): string {
  return i18n.ready ? i18n.m.domain.eras[era] : era;
}

export const ERA_LABELS: Readonly<Record<Era, string>> = /* @__PURE__ */ liveMap(getEraLabel);

export function getRegionLabel(region: Region): string {
  return i18n.ready ? i18n.m.domain.regions[region] : region;
}

export const REGION_LABELS: Readonly<Record<Region, string>> =
  /* @__PURE__ */ liveMap(getRegionLabel);

/**
 * Format ISO-3166-1 alpha-2 country/region code for non-compact prose, tooltips & search.
 * In `zh`, strictly outputs `中国台湾` / `中国香港` / `中国澳门` for TW / HK / MO.
 */
export function formatCountryName(countryCode: string): string {
  const code = countryCode.trim().toUpperCase();
  const hit = i18n.ready ? i18n.m.domain.countries?.[code] : undefined;
  return hit ?? code;
}

export function getEditionLabel(edition: CardEdition): string {
  return i18n.ready ? i18n.m.domain.editions[edition] : edition;
}

export const EDITION_LABELS: Readonly<Record<CardEdition, string>> =
  /* @__PURE__ */ liveMap(getEditionLabel);

export interface StatMetaItem {
  readonly key: StatKey;
  readonly code: string;
  readonly name: string;
  readonly desc: string;
}

export const STAT_META: readonly StatMetaItem[] = /* @__PURE__ */ (
  ["mec", "imp", "flx", "syn", "lon", "ach"] as const
).map((key) => ({
  key,
  get code() {
    return i18n.ready ? i18n.m.domain.stats[key].code : key.toUpperCase();
  },
  get name() {
    return i18n.ready ? i18n.m.domain.stats[key].name : key.toUpperCase();
  },
  get desc() {
    return i18n.ready ? i18n.m.domain.stats[key].desc : "";
  },
}));

export function getStatMeta(): readonly StatMetaItem[] {
  return STAT_META;
}

export function getUrPolicyDesc(
  policy: UrPoolPolicy,
): { tag: string; shortTag: string; detail: string } {
  return i18n.ready ? i18n.m.domain.urPolicies[policy] : { tag: policy, shortTag: policy, detail: "" };
}

export const UR_POLICY_DESC: Readonly<
  Record<UrPoolPolicy, { tag: string; shortTag: string; detail: string }>
> = /* @__PURE__ */ liveMap(getUrPolicyDesc);

// ============================================================================
// Heroes, National Teams, Season Labels, Imprints, Recipes, Trophies & Slots
// ============================================================================

const HERO_SLUG_ALIASES: Readonly<Record<string, HeroSlug>> = {
  "d.va": "dva",
  "soldier: 76": "soldier-76",
};

/** Format hero slug into localized official Blizzard hero name (42 catalog heroes across zh/en/es). */
export function formatHeroName(raw: string, _locale?: Locale): string {
  const trimmed = raw.trim().toLowerCase();
  const key = HERO_SLUG_ALIASES[trimmed] ?? trimmed;
  const hit = i18n.ready
    ? (i18n.m.domain.heroes as Record<string, string | undefined>)[key]
    : undefined;
  return (
    hit ??
    key
      .split(/[\s_-]+/)
      .filter(Boolean)
      .map((w) => w[0]!.toUpperCase() + w.slice(1))
      .join(" ")
  );
}

/** Localize OWWC national team names while preserving pro club proper names. */
export function formatTeamName(teamCode: string, fallbackTeamName: string): string {
  return (
    (i18n.ready
      ? (i18n.m.domain.nationalTeams as Record<string, string | undefined>)[
          teamCode as NationalTeamCode
        ]
      : undefined) ?? fallbackTeamName
  );
}

/** Localize seasonLabel tokens (`Career`, `Origin`, `Stockholm`, `Tokyo`) at runtime (0 JSON bytes). */
export function formatSeasonLabel(raw: string): string {
  if (!raw) return raw;
  const norm = raw.replace(/(\d{4})-(\d{4})/g, "$1–$2");
  if (!i18n.ready) return norm;
  const tok = i18n.m.domain.seasonTokens;
  return norm.replace(
    /\b(Career|Origin|Stockholm|Tokyo)\b/g,
    (w) => tok[w.toLowerCase() as keyof typeof tok],
  );
}

/** Map persisted canonical ZH PersonalImprintTag key to localized display stamp. */
export function formatImprintLabel(tag: PersonalImprintTag): string {
  return i18n.ready ? i18n.m.domain.imprints[tag] : tag;
}

export function formatRecipeName(recipeId: CraftRecipeId, fallback?: string): string {
  return (i18n.ready ? i18n.m.domain.recipes[recipeId] : undefined) ?? fallback ?? recipeId;
}

export function formatTrophy(
  trophyId: string,
  fallbackName = trophyId,
  fallbackDesc = "",
): { name: string; description: string } {
  return (
    (i18n.ready
      ? (
          i18n.m.domain.trophies as Record<string, { name: string; description: string } | undefined>
        )[trophyId as TrophyId]
      : undefined) ?? { name: fallbackName, description: fallbackDesc }
  );
}

export function formatRosterSlot(slot: DreamRosterSlotKey): string {
  return i18n.ready ? i18n.m.domain.rosterSlots[slot] : slot;
}

/** Locale-aware card archive serial (`#001 / 336` in zh, `NO. 001 / 336` in en, `N.º 001 / 336` in es). */
export function formatCatalogSerial(indexZeroBased: number, total: number): string {
  return `${i18n.ready ? i18n.m.meta.serialPrefix : "NO. "}${String(Math.max(1, indexZeroBased + 1)).padStart(3, "0")} / ${total || 336}`;
}

// ============================================================================
// Structured Core Output Formatters (Supply Hints, Ult Tags, Roster, Coach Brief)
// ============================================================================

export function formatSupplyShelfHint(hint: SupplyShelfSemanticHint): string {
  const p = hint.params;
  if (!i18n.ready || !p) return hint.text;
  const h = i18n.m.supply.shelfHints;
  if (hint.kind === "wishlist") return p.handle ? h.wishlist(p.handle) : hint.text;
  if (hint.kind === "folio_gap") {
    return p.folioTitle && p.ownedCount != null && p.totalCount != null
      ? h.folioGap(p.ownedCount, p.totalCount, p.folioTitle)
      : hint.text;
  }
  if (hint.kind === "roster_gap") return p.role ? h.rosterGap(formatRoleFull(p.role)) : hint.text;
  return p.unownedPct != null && p.unownedCount != null && p.poolSize != null
    ? h.unownedRate(p.unownedPct, p.unownedCount, p.poolSize)
    : h.fallback;
}

export function formatUltSetFitTag(tag: UltSetFitTag): string {
  const p = tag.params;
  if (!i18n.ready || !p) return tag.label;
  const f = i18n.m.reveal.ultSetFit;
  if (tag.kind === "folio_complete") return p.folioTitle ? f.folioComplete(p.folioTitle) : tag.label;
  if (tag.kind === "roster_upgrade") {
    const fmt = p.rosterFormat ?? "5v5";
    return p.isEmptySlot && p.ovr != null
      ? f.rosterEmptySlot(fmt, p.ovr)
      : p.ovrGain != null
        ? f.rosterUpgrade(fmt, p.ovrGain)
        : tag.label;
  }
  if (tag.kind === "wishlist") return f.wishlist;
  if (tag.kind === "new_card") return f.newCard;
  return (p.prisms ?? 0) > 0 ? f.dupUr(p.dust ?? 0) : f.dupDust(p.dust ?? 0);
}

export function formatRosterReaction(rx: RosterChemistryReaction): {
  label: string;
  detail: string;
} {
  const p = rx.params;
  if (!i18n.ready || !p) return { label: rx.label, detail: rx.detail };
  const r = i18n.m.binder.reactions;
  const c = rx.code;
  if (c.startsWith("dynasty:")) {
    return r.dynasty(p.synergyName ?? c.slice(8), p.matchedCount ?? rx.matchedCardIds.length, !!p.fromBond);
  }
  if (c.startsWith("national:")) {
    const normCode = normalizeNationalChemistryCode(p.country ?? c.slice(9));
    const displayCountry = i18n.locale === "zh" ? formatCountryName(normCode) : normCode;
    return r.national(displayCountry, p.matchedCount ?? rx.matchedCardIds.length);
  }
  if (c.startsWith("region:") && p.region) return r.region(p.region);
  if (c.startsWith("era_resonance:") && p.era) return r.eraResonance(p.era);
  if (c === "decade_span") return r.decadeSpan();
  if (c === "axis:support_pair") return r.supportPair();
  if (c === "axis:tank_pair") return r.tankPair();
  return { label: rx.label, detail: rx.detail };
}

export function formatCoachBrief(brief: NostalgiaCoachBrief): {
  headline: string;
  subline: string;
  commentary: string;
  eraSpanLabel: string;
} {
  const p = brief.params;
  if (!i18n.ready || !p) return brief;
  const cb = i18n.m.binder.coachBrief;
  if (p.isEmpty) return cb.empty;

  const eraSpanLabel =
    p.eras.length >= 4
      ? cb.eraSpanAllFour
      : p.eras.length > 1
        ? cb.eraSpanMulti(p.eras.join(" × "), p.yearSpan)
        : cb.eraSpanSingle(p.eras[0]!);

  const dyn =
    p.dynastySynergyName != null
      ? i18n.m.binder.reactions.dynasty(p.dynastySynergyName, 3, true).label
      : (p.dynastyReactionLabel ?? "");

  const sp = p.crossEraSupports;
  const headline =
    p.headlineKind === "decade" && p.anchorHandle
      ? cb.headlineDecade(p.anchorHandle)
      : p.headlineKind === "dynasty" && dyn
        ? cb.headlineDynasty(dyn)
        : p.headlineKind === "cross_era_support" && sp
          ? cb.headlineCrossEraSupport(sp[0].handle, sp[1].handle)
          : cb.headlineAnchor(p.anchorHandle ?? "", p.format);

  const segs: string[] = [];
  if (dyn) segs.push(cb.segDynasty(dyn));
  if (sp) segs.push(cb.segCrossEraSupport(sp[0].era, sp[0].handle, sp[1].era, sp[1].handle));
  if (p.hasMultiRegionWorldTeam) segs.push(cb.segMultiRegion(p.regions.length, p.regions.join(" / ")));
  else if (p.isSingleEraFullSquad && p.eras[0]) segs.push(cb.segSingleEra(p.eras[0]));
  if (!segs.length && p.anchorHandle) {
    segs.push(cb.segAnchorFallback(p.anchorHandle, p.anchorOvr ?? 0, p.anchorTeamCode ?? ""));
  }

  return {
    headline,
    subline: cb.subline({
      filled: p.filledCount,
      required: p.requiredCount,
      avgOvr: p.averageOvr,
      reactions: p.reactionCount,
      regionsJoined: p.regions.join("/"),
    }),
    commentary: segs.join(" "),
    eraSpanLabel,
  };
}

// ============================================================================
// Pure Numeric & WCAG Contrast Helpers (Locale-Invariant)
// ============================================================================

export function formatPct(prob: number): string {
  return `${(prob * 100).toFixed(2)}%`;
}

export function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    return [
      parseInt(clean[0]! + clean[0]!, 16),
      parseInt(clean[1]! + clean[1]!, 16),
      parseInt(clean[2]! + clean[2]!, 16),
    ];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [r, g, b];
    }
  }
  return null;
}

function channelToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHexRgb(hex);
  if (!rgb) return 0.1;
  return (
    0.2126 * channelToLinear(rgb[0]) +
    0.7152 * channelToLinear(rgb[1]) +
    0.0722 * channelToLinear(rgb[2])
  );
}

function rgbToHex(r: number, g: number, b: number): string {
  const toH = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, "0");
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

function contrastRatio(lumA: number, lumB: number): number {
  const hi = Math.max(lumA, lumB);
  const lo = Math.min(lumA, lumB);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Guarantee >= 4.6:1 WCAG AA contrast for ANY dynamic team/bond badge background:
 * compares actual contrast against #181B20 and #FFFFFF, and gently darkens mid-luminance
 * edge colors (L in ~0.18..0.23) when neither ink alone clears 4.6:1.
 */
export function getAccessibleBadgePair(bgHex: string): { bg: string; fg: string } {
  const lum = relativeLuminance(bgHex);
  const inkLum = relativeLuminance("#181B20");
  const cWhite = contrastRatio(lum, 1);
  const cInk = contrastRatio(lum, inkLum);
  if (cInk >= 4.6 && cInk >= cWhite) {
    return { bg: bgHex, fg: "#181B20" };
  }
  if (cWhite >= 4.6) {
    return { bg: bgHex, fg: "#FFFFFF" };
  }
  const rgb = parseHexRgb(bgHex);
  if (rgb) {
    let scale = 0.88;
    for (let i = 0; i < 6; i++) {
      const cand = rgbToHex(rgb[0] * scale, rgb[1] * scale, rgb[2] * scale);
      if (contrastRatio(relativeLuminance(cand), 1) >= 4.8) {
        return { bg: cand, fg: "#FFFFFF" };
      }
      scale *= 0.86;
    }
  }
  return { bg: "#181B20", fg: "#FFFFFF" };
}

/**
 * Clamp a dynamic stroke/radar color so it achieves >= 3.0:1 graphical contrast on light (#FFFFFF)
 * or dark obsidian (#0F172A) card substrates.
 */
export function clampStrokeForCardBg(hex: string, onDarkSubstrate = false): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return onDarkSubstrate ? "#94A3B8" : "#474D57";
  const lum = relativeLuminance(hex);
  if (onDarkSubstrate) {
    if (lum >= 0.28) return hex;
    const mix = 0.52;
    return rgbToHex(
      rgb[0] + (240 - rgb[0]) * mix,
      rgb[1] + (244 - rgb[1]) * mix,
      rgb[2] + (250 - rgb[2]) * mix,
    );
  }
  if (lum <= 0.28) return hex;
  let scale = 0.85;
  for (let i = 0; i < 6; i++) {
    const cand = rgbToHex(rgb[0] * scale, rgb[1] * scale, rgb[2] * scale);
    if (relativeLuminance(cand) <= 0.26) return cand;
    scale *= 0.82;
  }
  return rgbToHex(rgb[0] * scale, rgb[1] * scale, rgb[2] * scale);
}

/** Format 3-digit Swiss catalog index string (e.g. OW-S01 · #042/336). */
export function formatCatalogIndex(indexZeroBased: number, total: number): string {
  const num = String(Math.max(1, indexZeroBased + 1)).padStart(3, "0");
  return `OW-S01 · #${num}/${total || 336}`;
}
