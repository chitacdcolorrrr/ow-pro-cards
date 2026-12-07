import type {
  CardEdition,
  Era,
  Rarity,
  Region,
  Role,
  StatKey,
  UrPoolPolicy,
} from "@ow-pro-cards/core";

export const RARITY_META: Readonly<
  Record<
    Rarity,
    {
      label: string;
      emblem: string;
      textColor: string;
      badgeBg: string;
      borderColor: string;
      patternOpacity: number;
      isPrismatic?: boolean;
      anticipationMs: number;
      silenceMs: number;
    }
  >
> = {
  N: {
    label: "N · 常规",
    emblem: "○",
    textColor: "#4F5864",
    badgeBg: "#E5E7EB",
    borderColor: "#6B7280",
    patternOpacity: 0.08,
    anticipationMs: 220,
    silenceMs: 0,
  },
  R: {
    label: "R · 精良",
    emblem: "═",
    textColor: "#0369A1",
    badgeBg: "#E0F2FE",
    borderColor: "#0284C7",
    patternOpacity: 0.11,
    anticipationMs: 340,
    silenceMs: 0,
  },
  SR: {
    label: "SR · 史诗",
    emblem: "◆",
    textColor: "#6B21A8",
    badgeBg: "#F3E8FF",
    borderColor: "#7E22CE",
    patternOpacity: 0.14,
    anticipationMs: 680,
    silenceMs: 80,
  },
  SSR: {
    label: "SSR · 传奇",
    emblem: "✦",
    textColor: "#7C3A00",
    badgeBg: "#FEF3C7",
    borderColor: "#B45309",
    patternOpacity: 0.18,
    anticipationMs: 1150,
    silenceMs: 110,
  },
  UR: {
    label: "UR · 殿堂",
    emblem: "❖",
    textColor: "#0F172A",
    badgeBg: "linear-gradient(125deg, #CFFAFE 0%, #FEF3C7 48%, #FAE8FF 100%)",
    borderColor: "#0F172A",
    patternOpacity: 0.22,
    isPrismatic: true,
    anticipationMs: 1650,
    silenceMs: 150,
  },
};

export interface PackVisualSpec {
  accent: string;
  foilTint: string;
  seriesCode: string;
  shortTag: string;
}

/** 10 distinct pack foil treatments (V2-A) */
export const PACK_VISUAL_META: Readonly<Record<string, PackVisualSpec>> = {
  "ow-core": {
    accent: "#F06A00",
    foilTint: "rgba(240,106,0,0.12)",
    seriesCode: "S01 · CORE",
    shortTag: "全库标准",
  },
  "ow-elite": {
    accent: "#F59E0B",
    foilTint: "rgba(245,158,11,0.18)",
    seriesCode: "S01 · ELITE",
    shortTag: "槽3必SR+",
  },
  "region-kr": {
    accent: "#38BDF8",
    foilTint: "rgba(56,189,248,0.14)",
    seriesCode: "REG · KR",
    shortTag: "韩国赛区",
  },
  "region-na": {
    accent: "#FB7185",
    foilTint: "rgba(251,113,133,0.14)",
    seriesCode: "REG · NA",
    shortTag: "北美赛区",
  },
  "region-emea": {
    accent: "#A78BFA",
    foilTint: "rgba(167,139,250,0.14)",
    seriesCode: "REG · EMEA",
    shortTag: "欧中东非",
  },
  "region-cn": {
    accent: "#F87171",
    foilTint: "rgba(248,113,113,0.16)",
    seriesCode: "REG · CN",
    shortTag: "中国赛区",
  },
  "era-apex-owl": {
    accent: "#FBBF24",
    foilTint: "rgba(251,191,36,0.14)",
    seriesCode: "ERA · 16–23",
    shortTag: "复古纪元",
  },
  "era-owcs": {
    accent: "#2DD4BF",
    foilTint: "rgba(45,212,191,0.14)",
    seriesCode: "ERA · 24–26",
    shortTag: "现役OWCS",
  },
  "role-tank": {
    accent: "#60A5FA",
    foilTint: "rgba(96,165,250,0.14)",
    seriesCode: "ROLE · TANK",
    shortTag: "重装专池",
  },
  "role-damage": {
    accent: "#FB923C",
    foilTint: "rgba(251,146,60,0.15)",
    seriesCode: "ROLE · DMG",
    shortTag: "输出专池",
  },
  "role-support": {
    accent: "#34D399",
    foilTint: "rgba(52,211,153,0.14)",
    seriesCode: "ROLE · SUP",
    shortTag: "支援专池",
  },
};

export const ROLE_LABELS: Readonly<Record<Role, string>> = {
  TANK: "重装 TANK",
  DAMAGE: "输出 DMG",
  SUPPORT: "支援 SUP",
  FLEX: "全能 FLEX",
};

export const ERA_LABELS: Readonly<Record<Era, string>> = {
  APEX: "APEX (2016–17)",
  OWL: "OWL (2018–23)",
  OWCS: "OWCS (2024–26)",
  OWWC: "OWWC 世界杯",
};

export const REGION_LABELS: Readonly<Record<Region, string>> = {
  KR: "KR 韩国",
  NA: "NA 北美",
  EMEA: "EMEA 欧中东非",
  CN: "CN 中国",
  APAC: "APAC 亚太",
};

export const EDITION_LABELS: Readonly<Record<CardEdition, string>> = {
  CAREER: "生涯档案",
  ORIGIN: "元年传奇",
  ROLE_STAR: "最佳阵容",
  ICON: "跨代图腾",
  MVP: "赛季 MVP",
  CHAMPION: "冠军核心",
};

export const STAT_META: readonly {
  key: StatKey;
  code: string;
  name: string;
  desc: string;
}[] = [
  { key: "mec", code: "MEC", name: "枪法操作", desc: "个人机械上限、对枪压制力与关键击杀精准度" },
  { key: "imp", code: "IMP", name: "决胜影响", desc: "团战破局、残局兜底与季后赛高光接管能力" },
  { key: "flx", code: "FLX", name: "英雄池深度", desc: "跨版本英雄适配广度与多体系切换弹性" },
  { key: "syn", code: "SYN", name: "团队协同", desc: "集火联动、资源让渡与战队体系化学反应" },
  { key: "lon", code: "LON", name: "职业常青", desc: "跨赛季/跨时代巅峰持续年限与稳定输出" },
  { key: "ach", code: "ACH", name: "荣誉含金量", desc: "国际大赛冠军、MVP、最佳阵容等硬核荣誉" },
];

export const UR_POLICY_DESC: Readonly<
  Record<UrPoolPolicy, { tag: string; shortTag: string; detail: string }>
> = {
  full: {
    tag: "完整独立 UR 池 (≥8 UR)",
    shortTag: "100% 独立 UR 池",
    detail: "本池实卡 UR 充足，出 UR 或触发 150 抽保底时 100% 产自本主题池。",
  },
  fifty_fifty_standard: {
    tag: "公开 50/50 混合 UR 池 (3–7 UR)",
    shortTag: "50/50 混合池 · 150 锁主题",
    detail: "常态出 UR 时 50% 本主题 UR / 50% 全库常驻 UR；第 150 抽硬保底 100% 锁定本主题池 UR。",
  },
  cap_ssr: {
    tag: "SSR 封顶池 (<3 UR · 冻结 UR 保底)",
    shortTag: "SSR 封顶 · 冻结 UR 轨",
    detail: "本主题池 UR 不足 3 张，已隐藏 UR 行并将 UR 权重全部并入 SSR；本包严格不涨 UR 保底计数。",
  },
};

export function formatPct(prob: number): string {
  return `${(prob * 100).toFixed(2)}%`;
}

export function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

// ============================================================================
// V-F5: Dynamic Team / Bond Color WCAG Luminance Clamping Helpers
// ============================================================================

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
  // Mid-luminance dead-zone color (e.g., bright amber/cyan): darken bg slightly for crisp >= 4.7:1 white text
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
 * or dark obsidian (#0F172A) card substrates (fixes Rogue #0EA5E9 & SSG #CA8A04).
 */
export function clampStrokeForCardBg(hex: string, onDarkSubstrate = false): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return onDarkSubstrate ? "#94A3B8" : "#474D57";
  const lum = relativeLuminance(hex);
  if (onDarkSubstrate) {
    if (lum >= 0.28) return hex;
    // Lighten towards crisp cool silver-white for >= 4.5:1 on #0F172A
    const mix = 0.52;
    return rgbToHex(
      rgb[0] + (240 - rgb[0]) * mix,
      rgb[1] + (244 - rgb[1]) * mix,
      rgb[2] + (250 - rgb[2]) * mix,
    );
  }
  if (lum <= 0.28) return hex;
  // Darken uniformly until L <= 0.26 (>= 3.4:1 on #FFFFFF)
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

const HERO_NAME_OVERRIDES: Readonly<Record<string, string>> = {
  dva: "D.Va",
  "d.va": "D.Va",
  "soldier-76": "Soldier: 76",
  "soldier: 76": "Soldier: 76",
  lucio: "Lúcio",
  torbjorn: "Torbjörn",
  "wrecking-ball": "Wrecking Ball",
  "junker-queen": "Junker Queen",
};

/** Format hero slug into crisp display casing (e.g. "dva" -> "D.Va", "reinhardt" -> "Reinhardt"). */
export function formatHeroName(raw: string): string {
  const key = raw.trim().toLowerCase();
  if (HERO_NAME_OVERRIDES[key]) return HERO_NAME_OVERRIDES[key]!;
  return key
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
