import type { Rarity, StatsTuple } from "@ow-pro-cards/core";
import { clampStrokeForCardBg, relativeLuminance } from "./format.js";

declare const __HERO_MASK_SLUGS__: string[] | undefined;

export const CARD_W = 260;
export const CARD_H = 390; // Locked 5:7.5 (2:3)
export const ASTRO_CX = 130;
export const ASTRO_CY = 181;
export const ASTRO_R = 42;

export const STAT_SHORT_LABELS = ["枪法", "决胜", "池深", "协同", "常青", "荣誉"] as const;

const AVAILABLE_HERO_MASKS: ReadonlySet<string> = new Set(
  typeof __HERO_MASK_SLUGS__ !== "undefined"
    ? __HERO_MASK_SLUGS__
    : ["echo", "genji", "hanzo", "sojourn", "tracer"],
);

/** Resolve self-hosted WebP hero mask path for primary hero (returns null cleanly if mask not present yet). */
export function getPrimaryHeroMaskUrl(signatureHeroes: readonly string[]): string | null {
  const slug = signatureHeroes[0]?.trim().toLowerCase();
  if (!slug || !AVAILABLE_HERO_MASKS.has(slug)) return null;
  return `/heroes/${slug}.webp`;
}

export interface V5TierTokens {
  isLight: boolean;
  tierClass: string;
  inkClass: string;
  primary: string;
  subColor: string;
  microColor: string;
  rule: string;
  ruleStrong: string;
  divider: string;
  ribbonBg: string;
  oaBoxBg: string;
  oaBoxInk: string;
  cnSolidBg: string;
  cnSolidInk: string;
  spineColor: string;
  stampBg: string;
  stampBorder: string;
  stampText: string;
  backPanelBg: string;
  barFill: string;
  barTrack: string;
  // Astrolabe & Star-Sea colors
  ring: string;
  star: string;
  polyStroke: string;
  polyFill: string;
  fillOp: number;
  statVal: string;
  statHiVal: string;
  statLbl: string;
  halo: string;
  // Back contours
  contourMajor: string;
  contourMinor: string;
  contourMajorOp: number;
  contourMinorOp: number;
}

function resolveTeamSpineColor(hex: string, isLight: boolean): string {
  const lum = relativeLuminance(hex);
  if (isLight) {
    // Ensure vivid visible spine on light ivory N paper
    return lum > 0.42 ? clampStrokeForCardBg(hex, false) : hex;
  }
  // On dark card faces, lift very dark team colors while keeping vivid crimsons (#DC2626) untouched
  return lum < 0.08 ? clampStrokeForCardBg(hex, true) : hex;
}

export function getV5TierTokens(
  rarity: Rarity,
  unowned = false,
  teamPrimaryHex = "#DC2626",
): V5TierTokens {
  if (unowned) {
    return {
      isLight: true,
      tierClass: "v5-tier-unowned",
      inkClass: "text-[#242933]",
      primary: "#242933",
      subColor: "#474D57",
      microColor: "#4E5562",
      rule: "rgba(24,27,34,0.20)",
      ruleStrong: "rgba(24,27,34,0.44)",
      divider: "rgba(24,27,34,0.14)",
      ribbonBg: "rgba(24,27,34,0.05)",
      oaBoxBg: "#3A414E",
      oaBoxInk: "#F2EFE7",
      cnSolidBg: "#3A414E",
      cnSolidInk: "#F2EFE7",
      spineColor: "#64748B",
      stampBg: "#DFDACF",
      stampBorder: "rgba(24,27,34,0.24)",
      stampText: "#242933",
      backPanelBg: "rgba(242,239,231,0.72)",
      barFill: "#3A414E",
      barTrack: "rgba(24,27,34,0.12)",
      ring: "#2B313D",
      star: "#2B313D",
      polyStroke: "#2B313D",
      polyFill: "#2B313D",
      fillOp: 0.07,
      statVal: "#242933",
      statHiVal: "#242933",
      statLbl: "#474D57",
      halo: "#ECE8DF",
      contourMajor: "#2B313D",
      contourMinor: "#474D57",
      contourMajorOp: 0.22,
      contourMinorOp: 0.12,
    };
  }

  const spineColor = resolveTeamSpineColor(teamPrimaryHex, rarity === "N");

  switch (rarity) {
    case "N":
      return {
        isLight: true,
        tierClass: "v5-tier-N",
        inkClass: "text-[#14171F]",
        primary: "#14171F",
        subColor: "#454D5B",
        microColor: "#4D5564",
        rule: "rgba(22,26,34,0.24)",
        ruleStrong: "rgba(22,26,34,0.58)",
        divider: "rgba(22,26,34,0.14)",
        ribbonBg: "rgba(22,26,34,0.048)",
        oaBoxBg: "#161A22",
        oaBoxInk: "#FAF9F5",
        cnSolidBg: "#161A22",
        cnSolidInk: "#FAF9F5",
        spineColor,
        stampBg: "#EAE6DC",
        stampBorder: "rgba(22,26,34,0.24)",
        stampText: "#14171F",
        backPanelBg: "rgba(250,249,245,0.74)",
        barFill: "#161A22",
        barTrack: "rgba(22,26,34,0.12)",
        ring: "#161A22",
        star: "#161A22",
        polyStroke: "#161A22",
        polyFill: "#161A22",
        fillOp: 0.08,
        statVal: "#14171F",
        statHiVal: "#14171F",
        statLbl: "#454D5B",
        halo: "#FAF9F5",
        contourMajor: "#161A22",
        contourMinor: "#2D3442",
        contourMajorOp: 0.28,
        contourMinorOp: 0.16,
      };
    case "R":
      return {
        isLight: false,
        tierClass: "v5-tier-R",
        inkClass: "text-[#F8FBFF]",
        primary: "#F4F9FF",
        subColor: "#D8EEFF",
        microColor: "#BDE0FE",
        rule: "rgba(186,230,253,0.34)",
        ruleStrong: "rgba(224,242,254,0.72)",
        divider: "rgba(186,230,253,0.20)",
        ribbonBg: "rgba(8,26,54,0.56)",
        oaBoxBg: "rgba(186,230,253,0.20)",
        oaBoxInk: "#F0F9FF",
        cnSolidBg: "#E0F2FE",
        cnSolidInk: "#091E3C",
        spineColor,
        stampBg: "rgba(12,38,74,0.86)",
        stampBorder: "rgba(186,230,253,0.48)",
        stampText: "#E0F2FE",
        backPanelBg: "rgba(8,24,48,0.56)",
        barFill: "#7DD3FC",
        barTrack: "rgba(255,255,255,0.16)",
        ring: "#BAE6FD",
        star: "#E0F2FE",
        polyStroke: "#E0F2FE",
        polyFill: "#38BDF8",
        fillOp: 0.22,
        statVal: "#F8FAFC",
        statHiVal: "#7DD3FC",
        statLbl: "#D8EEFF",
        halo: "#0D274D",
        contourMajor: "#BAE6FD",
        contourMinor: "#60A5FA",
        contourMajorOp: 0.48,
        contourMinorOp: 0.27,
      };
    case "SR":
      return {
        isLight: false,
        tierClass: "v5-tier-SR",
        inkClass: "text-[#FAF7FF]",
        primary: "#FAF7FF",
        subColor: "#EDE0FF",
        microColor: "#DEC8FF",
        rule: "rgba(216,180,254,0.34)",
        ruleStrong: "rgba(233,213,255,0.72)",
        divider: "rgba(216,180,254,0.20)",
        ribbonBg: "rgba(22,7,46,0.58)",
        oaBoxBg: "rgba(233,213,255,0.20)",
        oaBoxInk: "#FAF5FF",
        cnSolidBg: "#F3E8FF",
        cnSolidInk: "#1B0738",
        spineColor,
        stampBg: "rgba(42,14,87,0.88)",
        stampBorder: "rgba(221,214,254,0.48)",
        stampText: "#F3E8FF",
        backPanelBg: "rgba(17,6,36,0.58)",
        barFill: "#D8B4FE",
        barTrack: "rgba(255,255,255,0.16)",
        ring: "#E9D5FF",
        star: "#FAF5FF",
        polyStroke: "#FAF5FF",
        polyFill: "#A855F7",
        fillOp: 0.24,
        statVal: "#FAF5FF",
        statHiVal: "#E9D5FF",
        statLbl: "#E5D0FF",
        halo: "#220C44",
        contourMajor: "#E9D5FF",
        contourMinor: "#A855F7",
        contourMajorOp: 0.46,
        contourMinorOp: 0.26,
      };
    case "SSR":
      return {
        isLight: false,
        tierClass: "v5-tier-SSR",
        inkClass: "v5-ink-gold",
        primary: "#FFFBF0",
        subColor: "#F0DFB6",
        microColor: "#E4CC93",
        rule: "rgba(245,215,130,0.40)",
        ruleStrong: "rgba(253,230,138,0.78)",
        divider: "rgba(245,215,130,0.22)",
        ribbonBg: "rgba(22,15,5,0.66)",
        oaBoxBg: "rgba(245,215,130,0.22)",
        oaBoxInk: "#FFF7DC",
        cnSolidBg: "#F5D782",
        cnSolidInk: "#1A1104",
        spineColor,
        stampBg: "rgba(42,29,8,0.92)",
        stampBorder: "rgba(245,215,130,0.70)",
        stampText: "#FBE39E",
        backPanelBg: "rgba(16,11,4,0.62)",
        barFill: "#F5D782",
        barTrack: "rgba(255,255,255,0.16)",
        ring: "#FDE68A",
        star: "#FFFBEB",
        polyStroke: "#FFF7D6",
        polyFill: "#EAB308",
        fillOp: 0.22,
        statVal: "#FFFBF0",
        statHiVal: "#FDE047",
        statLbl: "#F3D27A",
        halo: "#1D1407",
        contourMajor: "#FDE68A",
        contourMinor: "#D99B38",
        contourMajorOp: 0.46,
        contourMinorOp: 0.26,
      };
    case "UR":
    default:
      return {
        isLight: false,
        tierClass: "v5-tier-UR",
        inkClass: "v5-ink-prism",
        primary: "#F8FAFC",
        subColor: "#D2DEEE",
        microColor: "#B7C6DC",
        rule: "rgba(165,243,252,0.34)",
        ruleStrong: "rgba(165,243,252,0.72)",
        divider: "rgba(165,243,252,0.19)",
        ribbonBg: "rgba(7,12,24,0.68)",
        oaBoxBg: "rgba(165,243,252,0.18)",
        oaBoxInk: "#F8FAFC",
        cnSolidBg: "#E2E8F0",
        cnSolidInk: "#070C18",
        spineColor,
        stampBg: "rgba(10,16,32,0.92)",
        stampBorder: "rgba(165,243,252,0.65)",
        stampText: "#E0F7FF",
        backPanelBg: "rgba(6,10,18,0.64)",
        barFill: "linear-gradient(90deg, #67E8F9, #FDE68A, #F0ABFC)",
        barTrack: "rgba(255,255,255,0.16)",
        ring: "#A5F3FC",
        star: "#FFFFFF",
        polyStroke: "url(#prism)",
        polyFill: "url(#prism)",
        fillOp: 0.24,
        statVal: "#F8FAFC",
        statHiVal: "#67E8F9",
        statLbl: "#CBD5E1",
        halo: "#090F1E",
        contourMajor: "url(#prism)",
        contourMinor: "#94A3B8",
        contourMajorOp: 0.54,
        contourMinorOp: 0.25,
      };
  }
}

/** Responsive Syne 800 sizing so 2–12 char handles never clip inside the shared-rail corner-lug frame. */
export function getHandleFontStyle(
  handle: string,
  scale: "thumb" | "compact" | "std" | "showcase",
): string {
  const len = handle.trim().length;
  if (scale === "showcase") {
    if (len <= 5) return "font-size:32px;letter-spacing:0.07em;padding-left:0.07em;";
    if (len === 6) return "font-size:26px;letter-spacing:0.05em;padding-left:0.05em;";
    if (len <= 8) return "font-size:22px;letter-spacing:0.035em;padding-left:0.035em;";
    if (len <= 10) return "font-size:18.5px;letter-spacing:0.02em;padding-left:0.02em;";
    return "font-size:16px;letter-spacing:0.01em;padding-left:0.01em;";
  }
  if (scale === "std") {
    if (len <= 5) return "font-size:23px;letter-spacing:0.06em;padding-left:0.06em;";
    if (len === 6) return "font-size:19.5px;letter-spacing:0.04em;padding-left:0.04em;";
    if (len <= 8) return "font-size:16px;letter-spacing:0.025em;padding-left:0.025em;";
    if (len <= 10) return "font-size:13.5px;letter-spacing:0.01em;padding-left:0.01em;";
    return "font-size:11.5px;letter-spacing:-0.01em;";
  }
  if (scale === "compact") {
    if (len <= 5) return "font-size:20px;letter-spacing:0.055em;padding-left:0.055em;";
    if (len === 6) return "font-size:17.5px;letter-spacing:0.035em;padding-left:0.035em;";
    if (len <= 8) return "font-size:15px;letter-spacing:0.02em;padding-left:0.02em;";
    if (len <= 10) return "font-size:13px;letter-spacing:0.01em;padding-left:0.01em;";
    return "font-size:11px;letter-spacing:-0.015em;";
  }
  // thumb (<640px mobile, strictly >=11px floor)
  if (len <= 5) return "font-size:17px;letter-spacing:0.045em;padding-left:0.045em;";
  if (len === 6) return "font-size:15px;letter-spacing:0.03em;padding-left:0.03em;";
  if (len <= 8) return "font-size:13px;letter-spacing:0.015em;padding-left:0.015em;";
  if (len <= 10) return "font-size:11.5px;letter-spacing:-0.01em;";
  return "font-size:11px;letter-spacing:-0.045em;";
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// Precomputed Static Star-Sea & Astrolabe Geometry (Zero Per-Render Math)
// ============================================================================

export const UR_SPIRO_DEGS: readonly number[] = Array.from(
  { length: 16 },
  (_, i) => Number(((i * 180) / 16).toFixed(2)),
);

export const SSR_SUNBURST_RAYS: readonly {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
  w: number;
  op: number;
}[] = Array.from({ length: 48 }, (_, i) => {
  const a = (i * Math.PI * 2) / 48;
  const isMaj = i % 3 === 0;
  const r1 = 30;
  const r2 = isMaj ? 148 : 116;
  return {
    x1: (ASTRO_CX + Math.cos(a) * r1).toFixed(1),
    y1: (ASTRO_CY + Math.sin(a) * r1).toFixed(1),
    x2: (ASTRO_CX + Math.cos(a) * r2).toFixed(1),
    y2: (ASTRO_CY + Math.sin(a) * r2).toFixed(1),
    w: isMaj ? 0.78 : 0.45,
    op: isMaj ? 0.34 : 0.18,
  };
});

export const ASTRO_TICKS: readonly {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
  major: boolean;
}[] = Array.from({ length: 36 }, (_, i) => {
  const a = (i * Math.PI * 2) / 36;
  const major = i % 6 === 0;
  const rIn = major ? 45.8 : 48.0;
  const rOut = 51.0;
  return {
    x1: (ASTRO_CX + Math.cos(a) * rIn).toFixed(1),
    y1: (ASTRO_CY + Math.sin(a) * rIn).toFixed(1),
    x2: (ASTRO_CX + Math.cos(a) * rOut).toFixed(1),
    y2: (ASTRO_CY + Math.sin(a) * rOut).toFixed(1),
    major,
  };
});

function astroPolar(idx: number, ratio: number): [number, number] {
  const a = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
  return [
    ASTRO_CX + Math.cos(a) * ASTRO_R * ratio,
    ASTRO_CY + Math.sin(a) * ASTRO_R * ratio,
  ];
}

function makeHexPoints(ratio: number): string {
  return Array.from({ length: 6 }, (_, i) =>
    astroPolar(i, ratio)
      .map((n) => n.toFixed(1))
      .join(","),
  ).join(" ");
}

export const HEX_RING_OUTER = makeHexPoints(1);
export const HEX_RING_MID = makeHexPoints(0.66);
export const HEX_RING_INNER = makeHexPoints(0.33);

export const ASTRO_AXES: readonly { x2: string; y2: string }[] = Array.from(
  { length: 6 },
  (_, i) => {
    const [x, y] = astroPolar(i, 1);
    return { x2: x.toFixed(1), y2: y.toFixed(1) };
  },
);

export const STAT_LABEL_POS: readonly {
  lx: number;
  ly: number;
  anchor: "middle" | "start" | "end";
  isTopOrBot: boolean;
}[] = [
  { lx: ASTRO_CX, ly: ASTRO_CY - 57, anchor: "middle", isTopOrBot: true },
  { lx: ASTRO_CX + 57, ly: ASTRO_CY - 20, anchor: "start", isTopOrBot: false },
  { lx: ASTRO_CX + 57, ly: ASTRO_CY + 29, anchor: "start", isTopOrBot: false },
  { lx: ASTRO_CX, ly: ASTRO_CY + 63.5, anchor: "middle", isTopOrBot: true },
  { lx: ASTRO_CX - 57, ly: ASTRO_CY + 29, anchor: "end", isTopOrBot: false },
  { lx: ASTRO_CX - 57, ly: ASTRO_CY - 20, anchor: "end", isTopOrBot: false },
];

export function computeStatPolygon(stats: StatsTuple): string {
  return stats
    .map((v, i) =>
      astroPolar(i, Math.max(0.26, Math.min(1, v / 100)))
        .map((n) => n.toFixed(1))
        .join(","),
    )
    .join(" ");
}

export function computeStatVertices(
  stats: StatsTuple,
): readonly { px: number; py: number; val: number }[] {
  return stats.map((val, i) => {
    const [px, py] = astroPolar(i, Math.max(0.26, Math.min(1, val / 100)));
    return { px: Number(px.toFixed(1)), py: Number(py.toFixed(1)), val };
  });
}

// Memoized deterministic Star-Sea dust points
export interface StarPoint {
  cx: string;
  cy: string;
  r: string;
  op: string;
}

const starCache = new Map<string, readonly StarPoint[]>();

export function getStarSeaStars(seed: number, rarity: Rarity, isLight: boolean): readonly StarPoint[] {
  const key = `${seed}_${rarity}_${isLight ? 1 : 0}`;
  const hit = starCache.get(key);
  if (hit) return hit;

  const rand = mulberry32(seed * 199 + 37);
  const count = { N: 18, R: 26, SR: 34, SSR: 42, UR: 54 }[rarity];
  const maxY = ASTRO_CY + 75;
  const out: StarPoint[] = [];
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 20 + rand() * 124;
    const sx = ASTRO_CX + Math.cos(angle) * dist * 1.05;
    const sy = ASTRO_CY - 12 + Math.sin(angle) * dist * 1.02;
    if (sx < 14 || sx > 246 || sy < 20 || sy > maxY) continue;
    out.push({
      cx: sx.toFixed(1),
      cy: sy.toFixed(1),
      r: (0.55 + rand() * 1.05).toFixed(2),
      op: (isLight ? 0.14 + rand() * 0.16 : 0.30 + rand() * 0.54).toFixed(2),
    });
  }

  if (starCache.size > 128) {
    const firstKey = starCache.keys().next().value;
    if (firstKey !== undefined) starCache.delete(firstKey);
  }
  starCache.set(key, out);
  return out;
}

// ============================================================================
// 22-Level Complex Topographic Marching-Squares Contours (260×390 Card Back)
// ============================================================================

export interface BackContourPaths {
  major: string;
  minor: string;
}

const contourCache = new Map<number, BackContourPaths>();

const MS_TABLE: readonly (readonly [number, number][])[] = [
  [],
  [[3, 2]],
  [[2, 1]],
  [[3, 1]],
  [[0, 1]],
  [[0, 3], [2, 1]],
  [[0, 2]],
  [[0, 3]],
  [[0, 3]],
  [[0, 2]],
  [[0, 1], [3, 2]],
  [[0, 1]],
  [[3, 1]],
  [[2, 1]],
  [[3, 2]],
  [],
];

export function getBackContours(seed: number): BackContourPaths {
  const hit = contourCache.get(seed);
  if (hit) return hit;

  const cols = 28;
  const rows = 41;
  const cw = CARD_W / (cols - 1);
  const ch = CARD_H / (rows - 1);
  const rand = mulberry32(seed * 7331 + 1091);

  const peaks = Array.from({ length: 10 }, (_, i) => ({
    cx: -20 + rand() * (CARD_W + 40),
    cy: -20 + rand() * (CARD_H + 40),
    rx: 32 + rand() * 58,
    ry: 36 + rand() * 64,
    rot: rand() * Math.PI,
    amp: (i % 3 === 2 ? -0.8 : 1) * (0.68 + rand() * 0.65),
  }));

  const grid = new Float32Array(cols * rows);
  let minV = Infinity;
  let maxV = -Infinity;
  for (let j = 0; j < rows; j++) {
    const y = j * ch;
    for (let i = 0; i < cols; i++) {
      const x = i * cw;
      let v =
        0.26 * Math.sin(x * 0.025 + y * 0.018 + seed) +
        0.18 * Math.cos(x * 0.020 - y * 0.028 + seed * 1.7);
      for (const p of peaks) {
        const dx = x - p.cx;
        const dy = y - p.cy;
        const ca = Math.cos(p.rot);
        const sa = Math.sin(p.rot);
        const u = (dx * ca + dy * sa) / p.rx;
        const w = (-dx * sa + dy * ca) / p.ry;
        v += p.amp * Math.exp(-(u * u + w * w));
      }
      grid[j * cols + i] = v;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  }

  const levelsCount = 22;
  const majorParts: string[] = [];
  const minorParts: string[] = [];
  for (let lv = 1; lv <= levelsCount; lv++) {
    const iso = minV + ((maxV - minV) * lv) / (levelsCount + 1);
    const interp = (a: number, b: number, va: number, vb: number): number => {
      const d = vb - va;
      if (Math.abs(d) < 1e-6) return (a + b) * 0.5;
      return a + (b - a) * Math.max(0.05, Math.min(0.95, (iso - va) / d));
    };
    let d = "";
    for (let j = 0; j < rows - 1; j++) {
      const y0 = j * ch;
      const y1 = (j + 1) * ch;
      for (let i = 0; i < cols - 1; i++) {
        const x0 = i * cw;
        const x1 = (i + 1) * cw;
        const v0 = grid[j * cols + i]!;
        const v1 = grid[j * cols + i + 1]!;
        const v2 = grid[(j + 1) * cols + i + 1]!;
        const v3 = grid[(j + 1) * cols + i]!;
        const idx =
          (v0 >= iso ? 8 : 0) |
          (v1 >= iso ? 4 : 0) |
          (v2 >= iso ? 2 : 0) |
          (v3 >= iso ? 1 : 0);
        const pairs = MS_TABLE[idx]!;
        if (pairs.length === 0) continue;
        const edgePt = (e: number): [number, number] =>
          e === 0
            ? [interp(x0, x1, v0, v1), y0]
            : e === 1
              ? [x1, interp(y0, y1, v1, v2)]
              : e === 2
                ? [interp(x0, x1, v3, v2), y1]
                : [x0, interp(y0, y1, v0, v3)];
        for (const [eA, eB] of pairs) {
          const [ax, ay] = edgePt(eA);
          const [bx, by] = edgePt(eB);
          d += `M${ax.toFixed(1)} ${ay.toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}`;
        }
      }
    }
    if (d) {
      if (lv % 4 === 0) majorParts.push(d);
      else minorParts.push(d);
    }
  }

  const res: BackContourPaths = {
    major: majorParts.join(""),
    minor: minorParts.join(""),
  };
  if (contourCache.size > 32) {
    const firstKey = contourCache.keys().next().value;
    if (firstKey !== undefined) contourCache.delete(firstKey);
  }
  contourCache.set(seed, res);
  return res;
}
