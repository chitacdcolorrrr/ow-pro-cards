#!/usr/bin/env node
// Pure Node ESM SVG asset generator (zero external dependencies).
// Generates:
//   1. apps/web/src/lib/assets/card-patterns.ts (24 pre-baked organic topographic contour SVG textures, <= 18 KB Brotli)
//   2. apps/web/src/lib/assets/brand-icons.ts   (4 crisp role icons + <600 B inline `‹ hqh` wordmark + geometric emblems)

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "apps", "web", "src", "lib", "assets");
const PATTERNS_OUT = path.join(OUT_DIR, "card-patterns.ts");
const ICONS_OUT = path.join(OUT_DIR, "brand-icons.ts");

const MAX_PATTERNS_BROTLI_BYTES = 18 * 1024; // 18,432 bytes hard gate
const MAX_HQH_SVG_BYTES = 600; // < 600 bytes raw UTF-8 hard gate

// Deterministic PRNG (Mulberry32)
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth organic scalar field (Gaussian ridges + harmonic waves) for genuine topographic contours
function createTerrainField(seed) {
  const rand = mulberry32(seed * 9187 + 1337);
  const peakCount = 5 + (seed % 3);
  const peaks = [];
  for (let i = 0; i < peakCount; i++) {
    peaks.push({
      cx: -30 + rand() * 360,
      cy: -40 + rand() * 500,
      rx: 68 + rand() * 96,
      ry: 68 + rand() * 116,
      rot: rand() * Math.PI,
      amp: (i % 3 === 2 ? -0.65 : 1.0) * (0.7 + rand() * 0.65),
    });
  }
  const wx1 = 0.011 + rand() * 0.008;
  const wy1 = 0.009 + rand() * 0.008;
  const ph1 = rand() * Math.PI * 2;
  const wx2 = 0.016 + rand() * 0.007;
  const wy2 = 0.014 + rand() * 0.007;
  const ph2 = rand() * Math.PI * 2;

  return (x, y) => {
    let v =
      0.24 * Math.sin(x * wx1 + y * wy1 + ph1) +
      0.16 * Math.cos(x * wx2 - y * wy2 + ph2);
    for (const p of peaks) {
      const dx = x - p.cx;
      const dy = y - p.cy;
      const ca = Math.cos(p.rot);
      const sa = Math.sin(p.rot);
      const u = (dx * ca + dy * sa) / p.rx;
      const w = (-dx * sa + dy * ca) / p.ry;
      v += p.amp * Math.exp(-(u * u + w * w));
    }
    return v;
  };
}

// Marching Squares edge lookup table (edges: 0=top, 1=right, 2=bottom, 3=left)
const MS_TABLE = [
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

function extractContourPolylines(grid, cols, rows, cellW, cellH, iso) {
  const segs = [];

  const interp = (a, b, va, vb) => {
    const d = vb - va;
    if (Math.abs(d) < 1e-6) return (a + b) * 0.5;
    const t = Math.max(0.05, Math.min(0.95, (iso - va) / d));
    return a + (b - a) * t;
  };

  for (let j = 0; j < rows - 1; j++) {
    const y0 = j * cellH;
    const y1 = (j + 1) * cellH;
    for (let i = 0; i < cols - 1; i++) {
      const x0 = i * cellW;
      const x1 = (i + 1) * cellW;

      const v0 = grid[j * cols + i]; // top-left
      const v1 = grid[j * cols + i + 1]; // top-right
      const v2 = grid[(j + 1) * cols + i + 1]; // bottom-right
      const v3 = grid[(j + 1) * cols + i]; // bottom-left

      const idx =
        (v0 >= iso ? 8 : 0) |
        (v1 >= iso ? 4 : 0) |
        (v2 >= iso ? 2 : 0) |
        (v3 >= iso ? 1 : 0);

      const pairs = MS_TABLE[idx];
      if (!pairs.length) continue;

      const ptOnEdge = (edge) => {
        if (edge === 0) return [interp(x0, x1, v0, v1), y0];
        if (edge === 1) return [x1, interp(y0, y1, v1, v2)];
        if (edge === 2) return [interp(x0, x1, v3, v2), y1];
        return [x0, interp(y0, y1, v0, v3)];
      };

      for (const [eA, eB] of pairs) {
        segs.push([ptOnEdge(eA), ptOnEdge(eB)]);
      }
    }
  }

  // Stitch connected segments into continuous polylines
  const keyOf = (pt) => `${Math.round(pt[0] * 4)},${Math.round(pt[1] * 4)}`;
  const adj = new Map();
  for (let i = 0; i < segs.length; i++) {
    const [a, b] = segs[i];
    const ka = keyOf(a);
    const kb = keyOf(b);
    if (!adj.has(ka)) adj.set(ka, []);
    if (!adj.has(kb)) adj.set(kb, []);
    adj.get(ka).push({ seg: i, end: 0 });
    adj.get(kb).push({ seg: i, end: 1 });
  }

  const used = new Uint8Array(segs.length);
  const polylines = [];

  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const chain = [segs[i][0], segs[i][1]];

    // Extend forward
    while (true) {
      const tip = chain[chain.length - 1];
      const list = adj.get(keyOf(tip));
      let moved = false;
      if (list) {
        for (const item of list) {
          if (used[item.seg]) continue;
          used[item.seg] = 1;
          const [a, b] = segs[item.seg];
          chain.push(item.end === 0 ? b : a);
          moved = true;
          break;
        }
      }
      if (!moved) break;
    }

    // Extend backward
    while (true) {
      const head = chain[0];
      const list = adj.get(keyOf(head));
      let moved = false;
      if (list) {
        for (const item of list) {
          if (used[item.seg]) continue;
          used[item.seg] = 1;
          const [a, b] = segs[item.seg];
          chain.unshift(item.end === 0 ? b : a);
          moved = true;
          break;
        }
      }
      if (!moved) break;
    }

    if (chain.length >= 4) {
      polylines.push(chain);
    }
  }

  return polylines;
}

// Subsample + smooth quadratic Bezier SVG path encoder (compact integer coords for low Brotli)
function polylinesToSmoothPath(polylines, stride = 2) {
  const parts = [];
  for (const raw of polylines) {
    const closed =
      Math.hypot(raw[0][0] - raw[raw.length - 1][0], raw[0][1] - raw[raw.length - 1][1]) < 4;
    const pts = [];
    for (let i = 0; i < raw.length; i += stride) {
      pts.push(raw[i]);
    }
    if (!closed && pts[pts.length - 1] !== raw[raw.length - 1]) {
      pts.push(raw[raw.length - 1]);
    }
    if (pts.length < 3) continue;

    const f = (n) => Math.round(n);
    if (closed) {
      const m0x = f((pts[pts.length - 1][0] + pts[0][0]) * 0.5);
      const m0y = f((pts[pts.length - 1][1] + pts[0][1]) * 0.5);
      let d = `M${m0x} ${m0y}`;
      for (let i = 0; i < pts.length; i++) {
        const cur = pts[i];
        const nxt = pts[(i + 1) % pts.length];
        const mx = f((cur[0] + nxt[0]) * 0.5);
        const my = f((cur[1] + nxt[1]) * 0.5);
        d += `Q${f(cur[0])} ${f(cur[1])} ${mx} ${my}`;
      }
      d += "Z";
      parts.push(d);
    } else {
      let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
      for (let i = 1; i < pts.length - 1; i++) {
        const cur = pts[i];
        const nxt = pts[i + 1];
        const mx = f((cur[0] + nxt[0]) * 0.5);
        const my = f((cur[1] + nxt[1]) * 0.5);
        d += `Q${f(cur[0])} ${f(cur[1])} ${mx} ${my}`;
      }
      const last = pts[pts.length - 1];
      d += `L${f(last[0])} ${f(last[1])}`;
      parts.push(d);
    }
  }
  return parts.join("");
}

function buildTopoPatternSvg(seed) {
  const W = 300;
  const H = 420;
  const cols = 16;
  const rows = 22;
  const cellW = W / (cols - 1);
  const cellH = H / (rows - 1);
  const field = createTerrainField(seed + 1);

  const grid = new Float32Array(cols * rows);
  let minV = Infinity;
  let maxV = -Infinity;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const v = field(i * cellW, j * cellH);
      grid[j * cols + i] = v;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
  }

  // 6 elevation slices: 3 primary index contours (crisp bold) + 3 fine intermediate contours
  const levels = 6;
  const primaryPaths = [];
  const minorPaths = [];

  for (let k = 1; k <= levels; k++) {
    const frac = k / (levels + 1);
    const iso = minV + (maxV - minV) * frac;
    const chains = extractContourPolylines(grid, cols, rows, cellW, cellH, iso);
    const d = polylinesToSmoothPath(chains, 2);
    if (!d) continue;
    if (k % 2 === 0) {
      primaryPaths.push(d);
    } else {
      minorPaths.push(d);
    }
  }

  const pMajor = primaryPaths.join("");
  const pMinor = minorPaths.join("");

  // Subtle architectural prism diagonal accent (1 clean line per seed, adds sports-card foil depth)
  const diagY = 48 + ((seed * 37) % 140);
  const prismAccent = `<path d="M-20 ${diagY + 190}L320 ${diagY - 30}" stroke="var(--pat-b,currentColor)" stroke-opacity=".22" stroke-width="1"/>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">` +
    (pMinor
      ? `<path d="${pMinor}" stroke="var(--pat-a,currentColor)" stroke-opacity=".42" stroke-width=".95" stroke-linecap="round"/>`
      : "") +
    (pMajor
      ? `<path d="${pMajor}" stroke="var(--pat-ink,currentColor)" stroke-opacity=".68" stroke-width="1.35" stroke-linecap="round"/>`
      : "") +
    prismAccent +
    `</svg>`
  );
}

const TOPO_NAMES = [
  "King's Row Ridge",
  "Hanamura Basin",
  "Ilios Caldera",
  "Lijiang Crest",
  "Dorado Sierra",
  "Numbani Plateau",
  "Gibraltar Shelf",
  "Eichenwalde Pass",
  "Busan Contour",
  "Nepal Summit",
  "Oasis Dunes",
  "Rialto Canal",
  "Havana Coast",
  "Blizzard Slope",
  "Junkertown Mesa",
  "Volskaya Tundra",
  "Anubis Canyon",
  "Route 66 Gorge",
  "Hollywood Hills",
  "Midtown Spire",
  "Colosseo Arch",
  "Esperanca Bay",
  "Shambali Peak",
  "Samoa Atoll",
];

function buildPatterns() {
  return TOPO_NAMES.map((name, seed) => ({
    seed,
    id: `topo-${String(seed + 1).padStart(2, "0")}`,
    name,
    svg: buildTopoPatternSvg(seed),
  }));
}

// 4 Crisp Minimalist Role Micro-Icons (Zero Blizzard icons; unmistakably readable right next to player name)
const ROLE_ICONS = {
  TANK: {
    label: "重装",
    shortLabel: "TANK",
    color: "#2563EB",
    viewBox: "0 0 24 24",
    paths: [
      "M12 2.6L4.6 5.6V11.8C4.6 16.5 7.8 20 12 21.4C16.2 20 19.4 16.5 19.4 11.8V5.6L12 2.6Z",
      "M12 6.8V16.8",
    ],
  },
  DAMAGE: {
    label: "输出",
    shortLabel: "DMG",
    color: "#DC2626",
    viewBox: "0 0 24 24",
    paths: [
      // Three sleek vertical ballistic chevrons (classic DPS silhouette, crisp at 14px)
      "M6.5 18.5V9.5L8.2 5.5L9.9 9.5V18.5",
      "M10.3 18.5V8L12 4L13.7 8V18.5",
      "M14.1 18.5V9.5L15.8 5.5L17.5 9.5V18.5",
      "M5.5 20H18.5",
    ],
  },
  SUPPORT: {
    label: "支援",
    shortLabel: "SUP",
    color: "#059669",
    viewBox: "0 0 24 24",
    paths: [
      "M9.2 3.8H14.8V9.2H20.2V14.8H14.8V20.2H9.2V14.8H3.8V9.2H9.2V3.8Z",
    ],
  },
  FLEX: {
    label: "全能",
    shortLabel: "FLEX",
    color: "#D97706",
    viewBox: "0 0 24 24",
    paths: [
      "M12 2.6L15.1 8.9L21.4 12L15.1 15.1L12 21.4L8.9 15.1L2.6 12L8.9 8.9L12 2.6Z",
    ],
  },
};

// <600 B inline `<svg>` `‹ hqh` return-navigation wordmark.
const HQH_RETURN_MARK_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 68 28" width="68" height="28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
  `<path d="M9.5 7.5L4.5 14l5 6.5" stroke-width="2.1"/>` +
  `<path d="M18.5 5.5c-.4 5.2-.5 10.6-.2 15.8m.1-5.8c1.9-3.1 6.7-3.4 7.7.4.5 1.8.4 3.7.5 5.4M42 13.8c-1.8-2.4-6.4-2.2-7.8.6-1.3 2.6-.1 6.3 2.9 6.6 2.5.2 4.3-1.6 4.9-3.9m.2-4.6c-.2 4.7-.1 9.5.3 13.2M50 5.5c-.3 5.2-.4 10.6-.1 15.8m.1-5.8c1.9-3.1 6.7-3.4 7.7.4.5 1.8.4 3.7.5 5.4" stroke-width="2.5"/>` +
  `</svg>`;

const HQH_WORDMARK_ONLY_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 28" width="52" height="28" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
  `<path d="M6.5 5.5c-.4 5.2-.5 10.6-.2 15.8m.1-5.8c1.9-3.1 6.7-3.4 7.7.4.5 1.8.4 3.7.5 5.4M30 13.8c-1.8-2.4-6.4-2.2-7.8.6-1.3 2.6-.1 6.3 2.9 6.6 2.5.2 4.3-1.6 4.9-3.9m.2-4.6c-.2 4.7-.1 9.5.3 13.2M38 5.5c-.3 5.2-.4 10.6-.1 15.8m.1-5.8c1.9-3.1 6.7-3.4 7.7.4.5 1.8.4 3.7.5 5.4"/>` +
  `</svg>`;

const TEAM_CREST_SHAPES = {
  shield: "M24 3L42 10V23C42 33.4 34.4 41.2 24 45C13.6 41.2 6 33.4 6 23V10L24 3Z",
  hex: "M24 3L42 13.5V34.5L24 45L6 34.5V13.5L24 3Z",
  chamfer: "M11 4H37L44 11V37L37 44H11L4 37V11L11 4Z",
};

function generate() {
  const patterns = buildPatterns();
  if (patterns.length !== 24) {
    throw new Error(`Expected exactly 24 patterns, got ${patterns.length}`);
  }

  const rawSvgBundle = Buffer.from(patterns.map((p) => p.svg).join("\n"), "utf8");
  const svgBundleBrotli = zlib.brotliCompressSync(rawSvgBundle, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
    },
  });

  const patternsTs = `// Auto-generated by scripts/generate-svg-patterns.mjs — do not edit manually.
// 24 pre-baked organic topographic contour SVG textures (Marching Squares, zero external URLs).
// Supports dynamic theming via CSS variables: --pat-a, --pat-b, --pat-ink.

export interface CardPatternAsset {
  readonly seed: number;
  readonly id: string;
  readonly name: string;
  readonly svg: string;
}

export const CARD_PATTERN_COUNT = 24 as const;

export const CARD_PATTERNS: readonly CardPatternAsset[] = ${JSON.stringify(patterns, null, 2)} as const;

export function getCardPattern(seed: number): CardPatternAsset {
  const idx = ((Math.trunc(seed) % CARD_PATTERN_COUNT) + CARD_PATTERN_COUNT) % CARD_PATTERN_COUNT;
  return CARD_PATTERNS[idx]!;
}
`;

  const patternsTsBrotli = zlib.brotliCompressSync(Buffer.from(patternsTs, "utf8"), {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
    },
  });

  if (svgBundleBrotli.length > MAX_PATTERNS_BROTLI_BYTES) {
    throw new Error(
      `[BUDGET EXCEEDED] 24 SVG patterns Brotli ${svgBundleBrotli.length} B > ${MAX_PATTERNS_BROTLI_BYTES} B (18 KB)`
    );
  }
  if (patternsTsBrotli.length > MAX_PATTERNS_BROTLI_BYTES) {
    throw new Error(
      `[BUDGET EXCEEDED] card-patterns.ts Brotli ${patternsTsBrotli.length} B > ${MAX_PATTERNS_BROTLI_BYTES} B (18 KB)`
    );
  }

  const hqhBytes = Buffer.byteLength(HQH_RETURN_MARK_SVG, "utf8");
  if (hqhBytes >= MAX_HQH_SVG_BYTES) {
    throw new Error(
      `[BUDGET EXCEEDED] HQH_RETURN_MARK_SVG is ${hqhBytes} B (must be < ${MAX_HQH_SVG_BYTES} B)`
    );
  }

  const roleSvgs = Object.fromEntries(
    Object.entries(ROLE_ICONS).map(([role, icon]) => [
      role,
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${icon.viewBox}" fill="none" aria-hidden="true">` +
        icon.paths
          .map(
            (d) =>
              `<path d="${d}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
          )
          .join("") +
        `</svg>`,
    ])
  );

  const brandIconsTs = `// Auto-generated by scripts/generate-svg-patterns.mjs — do not edit manually.
// Original minimalist role geometric icons, <600 B inline \`‹ hqh\` return wordmark, and geometric crest frames.
// Zero Blizzard icons, zero official club logos, zero external font requests.

export type BrandRoleKey = "TANK" | "DAMAGE" | "SUPPORT" | "FLEX";

export interface RoleIconAsset {
  readonly label: string;
  readonly shortLabel: string;
  readonly color: string;
  readonly viewBox: string;
  readonly paths: readonly string[];
}

export const ROLE_ICON_PATHS: Readonly<Record<BrandRoleKey, RoleIconAsset>> = ${JSON.stringify(ROLE_ICONS, null, 2)} as const;

export const ROLE_ICON_SVGS: Readonly<Record<BrandRoleKey, string>> = ${JSON.stringify(roleSvgs, null, 2)} as const;

/** Inline \`‹ hqh\` return-navigation wordmark (${hqhBytes} B raw UTF-8, < 600 B budget, 0 external fonts). */
export const HQH_RETURN_MARK_SVG = ${JSON.stringify(HQH_RETURN_MARK_SVG)} as const;

export const HQH_RETURN_MARK_BYTES = ${hqhBytes} as const;

/** Standalone \`hqh\` handwritten wordmark without return chevron. */
export const HQH_WORDMARK_ONLY_SVG = ${JSON.stringify(HQH_WORDMARK_ONLY_SVG)} as const;

/** Pure geometric frame paths (viewBox 0 0 48 48) for programmatic team monogram emblems. */
export const TEAM_CREST_SHAPES = ${JSON.stringify(TEAM_CREST_SHAPES, null, 2)} as const;

export type TeamCrestShape = keyof typeof TEAM_CREST_SHAPES;
`;

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(PATTERNS_OUT, patternsTs, "utf8");
  fs.writeFileSync(ICONS_OUT, brandIconsTs, "utf8");

  console.log(`[generate-svg-patterns] OK`);
  console.log(
    `  24 Topo SVG patterns raw=${rawSvgBundle.length} B (${(rawSvgBundle.length / 1024).toFixed(2)} KB) | brotli=${svgBundleBrotli.length} B (${(svgBundleBrotli.length / 1024).toFixed(2)} KB <= 18.00 KB)`
  );
  console.log(
    `  card-patterns.ts     raw=${Buffer.byteLength(patternsTs, "utf8")} B | brotli=${patternsTsBrotli.length} B (${(patternsTsBrotli.length / 1024).toFixed(2)} KB <= 18.00 KB)`
  );
  console.log(
    `  HQH_RETURN_MARK      raw=${hqhBytes} B (< 600 B) | Role icons: ${Object.keys(ROLE_ICONS).join(", ")}`
  );
}

generate();
