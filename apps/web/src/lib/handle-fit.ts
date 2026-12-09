export type HandleScale = "thumb" | "compact" | "std" | "showcase" | "back";

/**
 * Exact uppercase glyph advance widths (in em) extracted from self-hosted
 * apps/web/public/fonts/syne-800.woff2 (UPM=1000, zero kerning / GPOS lookups=0).
 */
export const SYNE_800_ADV_EM: Readonly<Record<string, number>> = {
  A: 1.16,
  B: 1.14,
  C: 1.316,
  D: 1.302,
  E: 1.14,
  F: 1.128,
  G: 1.34,
  H: 1.28,
  I: 0.42,
  J: 1.004,
  K: 1.215,
  L: 0.943,
  M: 1.58,
  N: 1.3,
  O: 1.33,
  P: 1.177,
  Q: 1.33,
  R: 1.232,
  S: 1.056,
  T: 1.1,
  U: 1.289,
  V: 1.16,
  W: 1.882,
  X: 1.14,
  Y: 1.07,
  Z: 1.2,
  "0": 1.066,
  "1": 0.529,
  "2": 1.003,
  "3": 1.055,
  "4": 1.094,
  "5": 1.015,
  "6": 1.133,
  "7": 1.153,
  "8": 1.081,
  "9": 1.158,
  " ": 0.31,
  "-": 0.59,
  _: 0.98,
  ".": 0.354,
  "'": 0.3,
};

const DEFAULT_SYNE_ADV_EM = 1.25;
const MIN_HANDLE_FONT_PX = 11;
/** Target fill ratio (%) of query container content-box width, leaving visual air inside corner lugs. */
const HANDLE_FIT_FILL_PCT = 94;

interface HandleScaleSpec {
  readonly maxPx: number;
  readonly centered: boolean;
  readonly lsTiers: readonly (readonly [maxAdvEm: number, lsEm: number])[];
}

const HANDLE_SCALE_SPECS: Readonly<Record<HandleScale, HandleScaleSpec>> = {
  showcase: {
    maxPx: 32,
    centered: true,
    lsTiers: [
      [6.2, 0.065],
      [8.2, 0.04],
      [10.5, 0.025],
      [12.5, 0.015],
      [Number.POSITIVE_INFINITY, 0.005],
    ],
  },
  std: {
    maxPx: 23,
    centered: true,
    lsTiers: [
      [6.2, 0.055],
      [8.2, 0.035],
      [10.5, 0.02],
      [12.5, 0.01],
      [Number.POSITIVE_INFINITY, -0.01],
    ],
  },
  compact: {
    maxPx: 20,
    centered: true,
    lsTiers: [
      [6.2, 0.05],
      [8.2, 0.03],
      [10.5, 0.015],
      [12.5, 0.005],
      [Number.POSITIVE_INFINITY, -0.015],
    ],
  },
  thumb: {
    maxPx: 17,
    centered: true,
    lsTiers: [
      [6.2, 0.04],
      [8.2, 0.025],
      [10.5, 0.01],
      [12.5, -0.01],
      [Number.POSITIVE_INFINITY, -0.04],
    ],
  },
  back: {
    maxPx: 20,
    centered: false,
    lsTiers: [
      [6.2, 0.05],
      [8.2, 0.03],
      [10.5, 0.015],
      [12.5, 0.005],
      [Number.POSITIVE_INFINITY, -0.01],
    ],
  },
};

function normalizeHandleForMetrics(handle: string): string {
  return handle
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

/** Estimate total Syne 800 uppercase glyph advance width (in em) before letter-spacing. */
export function estimateSyne800AdvanceEm(handle: string): number {
  const normalized = normalizeHandleForMetrics(handle);
  let sum = 0;
  for (const ch of normalized) {
    sum += SYNE_800_ADV_EM[ch] ?? DEFAULT_SYNE_ADV_EM;
  }
  return sum;
}

/**
 * Width-aware, container-responsive Syne 800 sizing (`clamp(11px, <cqi>, <maxPx>)`)
 * so wide short names (e.g. KMoMo, Moowe) and long names (e.g. Kenmohororo, YangXiaoLong)
 * shrink smoothly to fit inside their corner-lug frame across every card width.
 */
export function getHandleFontStyle(handle: string, scale: HandleScale): string {
  const normalized = normalizeHandleForMetrics(handle);
  const charCount = normalized.length;
  const advEm = estimateSyne800AdvanceEm(normalized);
  const spec = HANDLE_SCALE_SPECS[scale];

  let ls = spec.lsTiers[spec.lsTiers.length - 1]![1];
  for (const [maxAdv, tierLs] of spec.lsTiers) {
    if (advEm <= maxAdv) {
      ls = tierLs;
      break;
    }
  }

  const padEm = spec.centered && ls > 0 ? ls : 0;
  const totalEm = Math.max(1, advEm + charCount * ls + padEm);
  const fitCqi = Number((HANDLE_FIT_FILL_PCT / totalEm).toFixed(3));

  return `font-size:clamp(${MIN_HANDLE_FONT_PX}px,${fitCqi}cqi,${spec.maxPx}px);letter-spacing:${ls}em;${
    padEm > 0 ? `padding-left:${padEm}em;` : ""
  }`;
}
