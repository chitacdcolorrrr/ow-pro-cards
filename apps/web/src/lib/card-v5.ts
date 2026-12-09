import type { Rarity, StatsTuple } from "@ow-pro-cards/core";
import { clampStrokeForCardBg, relativeLuminance } from "./format.js";
import { i18n } from "./i18n/index.svelte.js";

declare const __HERO_MASK_SLUGS__: string[] | undefined;

export const CARD_W = 260;
export const CARD_H = 390; // Locked 5:7.5 (2:3)
export const ASTRO_CX = 130;
export const ASTRO_CY = 181;
export const ASTRO_R = 42;

const FALLBACK_STAT_SHORT_LABELS = ["MEC", "IMP", "FLX", "SYN", "LON", "ACH"] as const;

export const STAT_SHORT_LABELS = FALLBACK_STAT_SHORT_LABELS;

/** Reactive localized 6-axis stat short codes (2 CJK chars in zh, 3-char Latin in en/es). */
export function getStatShortLabels(): readonly [
  string,
  string,
  string,
  string,
  string,
  string,
] {
  if (!i18n.ready) return FALLBACK_STAT_SHORT_LABELS;
  const s = i18n.m.domain.stats;
  return [s.mec.code, s.imp.code, s.flx.code, s.syn.code, s.lon.code, s.ach.code];
}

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

type TierTuple = readonly [
  isLight: boolean,
  tierClass: string,
  inkClass: string,
  primary: string,
  subColor: string,
  microColor: string,
  rule: string,
  ruleStrong: string,
  divider: string,
  ribbonBg: string,
  oaBoxBg: string,
  oaBoxInk: string,
  cnSolidBg: string,
  cnSolidInk: string,
  stampBg: string,
  stampBorder: string,
  stampText: string,
  backPanelBg: string,
  barFill: string,
  barTrack: string,
  ring: string,
  star: string,
  polyStroke: string,
  polyFill: string,
  fillOp: number,
  statVal: string,
  statHiVal: string,
  statLbl: string,
  halo: string,
  contourMajor: string,
  contourMinor: string,
  contourMajorOp: number,
  contourMinorOp: number,
];

const TIER_TUPLES: Readonly<Record<Rarity | "UNOWNED", TierTuple>> = {
  UNOWNED: [
    true, "v5-tier-unowned", "text-[#242933]", "#242933", "#474D57", "#4E5562",
    "rgba(24,27,34,0.20)", "rgba(24,27,34,0.44)", "rgba(24,27,34,0.14)", "rgba(24,27,34,0.05)",
    "#3A414E", "#F2EFE7", "#3A414E", "#F2EFE7", "#DFDACF", "rgba(24,27,34,0.24)", "#242933",
    "rgba(242,239,231,0.72)", "#3A414E", "rgba(24,27,34,0.12)", "#2B313D", "#2B313D",
    "#2B313D", "#2B313D", 0.07, "#242933", "#242933", "#474D57", "#ECE8DF",
    "#2B313D", "#474D57", 0.22, 0.12,
  ],
  N: [
    true, "v5-tier-N", "text-[#14171F]", "#14171F", "#454D5B", "#4D5564",
    "rgba(22,26,34,0.24)", "rgba(22,26,34,0.58)", "rgba(22,26,34,0.14)", "rgba(22,26,34,0.048)",
    "#161A22", "#FAF9F5", "#161A22", "#FAF9F5", "#EAE6DC", "rgba(22,26,34,0.24)", "#14171F",
    "rgba(250,249,245,0.74)", "#161A22", "rgba(22,26,34,0.12)", "#161A22", "#161A22",
    "#161A22", "#161A22", 0.08, "#14171F", "#14171F", "#454D5B", "#FAF9F5",
    "#161A22", "#2D3442", 0.28, 0.16,
  ],
  R: [
    false, "v5-tier-R", "text-[#F8FBFF]", "#F4F9FF", "#D8EEFF", "#BDE0FE",
    "rgba(186,230,253,0.34)", "rgba(224,242,254,0.72)", "rgba(186,230,253,0.20)", "rgba(8,26,54,0.56)",
    "rgba(186,230,253,0.20)", "#F0F9FF", "#E0F2FE", "#091E3C", "rgba(12,38,74,0.86)", "rgba(186,230,253,0.48)", "#E0F2FE",
    "rgba(8,24,48,0.56)", "#7DD3FC", "rgba(255,255,255,0.16)", "#BAE6FD", "#E0F2FE",
    "#E0F2FE", "#38BDF8", 0.22, "#F8FAFC", "#7DD3FC", "#D8EEFF", "#0D274D",
    "#BAE6FD", "#60A5FA", 0.48, 0.27,
  ],
  SR: [
    false, "v5-tier-SR", "text-[#FAF7FF]", "#FAF7FF", "#EDE0FF", "#DEC8FF",
    "rgba(216,180,254,0.34)", "rgba(233,213,255,0.72)", "rgba(216,180,254,0.20)", "rgba(22,7,46,0.58)",
    "rgba(233,213,255,0.20)", "#FAF5FF", "#F3E8FF", "#1B0738", "rgba(42,14,87,0.88)", "rgba(221,214,254,0.48)", "#F3E8FF",
    "rgba(17,6,36,0.58)", "#D8B4FE", "rgba(255,255,255,0.16)", "#E9D5FF", "#FAF5FF",
    "#FAF5FF", "#A855F7", 0.24, "#FAF5FF", "#E9D5FF", "#E5D0FF", "#220C44",
    "#E9D5FF", "#A855F7", 0.46, 0.26,
  ],
  SSR: [
    false, "v5-tier-SSR", "v5-ink-gold", "#FFFBF0", "#F0DFB6", "#E4CC93",
    "rgba(245,215,130,0.40)", "rgba(253,230,138,0.78)", "rgba(245,215,130,0.22)", "rgba(22,15,5,0.66)",
    "rgba(245,215,130,0.22)", "#FFF7DC", "#F5D782", "#1A1104", "rgba(42,29,8,0.92)", "rgba(245,215,130,0.70)", "#FBE39E",
    "rgba(16,11,4,0.62)", "#F5D782", "rgba(255,255,255,0.16)", "#FDE68A", "#FFFBEB",
    "#FFF7D6", "#EAB308", 0.22, "#FFFBF0", "#FDE047", "#F3D27A", "#1D1407",
    "#FDE68A", "#D99B38", 0.46, 0.26,
  ],
  UR: [
    false, "v5-tier-UR", "v5-ink-prism", "#F8FAFC", "#D2DEEE", "#B7C6DC",
    "rgba(165,243,252,0.34)", "rgba(165,243,252,0.72)", "rgba(165,243,252,0.19)", "rgba(7,12,24,0.68)",
    "rgba(165,243,252,0.18)", "#F8FAFC", "#E2E8F0", "#070C18", "rgba(10,16,32,0.92)", "rgba(165,243,252,0.65)", "#E0F7FF",
    "rgba(6,10,18,0.64)", "linear-gradient(90deg, #67E8F9, #FDE68A, #F0ABFC)", "rgba(255,255,255,0.16)", "#A5F3FC", "#FFFFFF",
    "url(#prism)", "url(#prism)", 0.24, "#F8FAFC", "#67E8F9", "#CBD5E1", "#090F1E",
    "url(#prism)", "#94A3B8", 0.54, 0.25,
  ],
};

export function getV5TierTokens(
  rarity: Rarity,
  unowned = false,
  teamPrimaryHex = "#DC2626",
): V5TierTokens {
  const t = TIER_TUPLES[unowned ? "UNOWNED" : rarity] ?? TIER_TUPLES.UR;
  const spineColor = unowned
    ? "#64748B"
    : resolveTeamSpineColor(teamPrimaryHex, rarity === "N");
  return {
    isLight: t[0],
    tierClass: t[1],
    inkClass: t[2],
    primary: t[3],
    subColor: t[4],
    microColor: t[5],
    rule: t[6],
    ruleStrong: t[7],
    divider: t[8],
    ribbonBg: t[9],
    oaBoxBg: t[10],
    oaBoxInk: t[11],
    cnSolidBg: t[12],
    cnSolidInk: t[13],
    spineColor,
    stampBg: t[14],
    stampBorder: t[15],
    stampText: t[16],
    backPanelBg: t[17],
    barFill: t[18],
    barTrack: t[19],
    ring: t[20],
    star: t[21],
    polyStroke: t[22],
    polyFill: t[23],
    fillOp: t[24],
    statVal: t[25],
    statHiVal: t[26],
    statLbl: t[27],
    halo: t[28],
    contourMajor: t[29],
    contourMinor: t[30],
    contourMajorOp: t[31],
    contourMinorOp: t[32],
  };
}

const HANDLE_FONT_TABLE: Readonly<
  Record<"showcase" | "std" | "compact" | "thumb", readonly (readonly [number, number])[]>
> = {
  showcase: [
    [32, 0.07],
    [26, 0.05],
    [22, 0.035],
    [18.5, 0.02],
    [16, 0.01],
  ],
  std: [
    [23, 0.06],
    [19.5, 0.04],
    [16, 0.025],
    [13.5, 0.01],
    [11.5, -0.01],
  ],
  compact: [
    [20, 0.055],
    [17.5, 0.035],
    [15, 0.02],
    [13, 0.01],
    [11, -0.015],
  ],
  thumb: [
    [17, 0.045],
    [15, 0.03],
    [13, 0.015],
    [11.5, -0.01],
    [11, -0.045],
  ],
};

/** Responsive Syne 800 sizing so 2–12 char handles never clip inside the shared-rail corner-lug frame. */
export function getHandleFontStyle(
  handle: string,
  scale: "thumb" | "compact" | "std" | "showcase",
): string {
  const len = handle.trim().length;
  const idx = len <= 5 ? 0 : len === 6 ? 1 : len <= 8 ? 2 : len <= 10 ? 3 : 4;
  const [px, ls] = HANDLE_FONT_TABLE[scale][idx]!;
  return `font-size:${px}px;letter-spacing:${ls}em;${ls > 0 ? `padding-left:${ls}em;` : ""}`;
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
