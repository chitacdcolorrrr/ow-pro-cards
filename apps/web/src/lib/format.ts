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
      textColor: string;
      badgeBg: string;
      borderColor: string;
      isPrismatic?: boolean;
      anticipationMs: number;
      silenceMs: number;
    }
  >
> = {
  N: {
    label: "N · 常规",
    textColor: "#4F5864",
    badgeBg: "#E5E7EB",
    borderColor: "#9CA3AF",
    anticipationMs: 220,
    silenceMs: 0,
  },
  R: {
    label: "R · 精良",
    textColor: "#1A56DB",
    badgeBg: "#DBEAFE",
    borderColor: "#3B82F6",
    anticipationMs: 340,
    silenceMs: 0,
  },
  SR: {
    label: "SR · 史诗",
    textColor: "#7E22CE",
    badgeBg: "#F3E8FF",
    borderColor: "#9333EA",
    anticipationMs: 680,
    silenceMs: 80,
  },
  SSR: {
    label: "SSR · 传奇",
    textColor: "#9A4D00",
    badgeBg: "#FEF3C7",
    borderColor: "#D97706",
    anticipationMs: 1150,
    silenceMs: 110,
  },
  UR: {
    label: "UR · 殿堂",
    textColor: "#0F172A",
    badgeBg: "linear-gradient(125deg, #CFFAFE 0%, #FEF3C7 48%, #FAE8FF 100%)",
    borderColor: "#0F172A",
    isPrismatic: true,
    anticipationMs: 1650,
    silenceMs: 150,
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

export const UR_POLICY_DESC: Readonly<Record<UrPoolPolicy, { tag: string; detail: string }>> = {
  full: {
    tag: "完整独立 UR 池 (≥8 UR)",
    detail: "本池实卡 UR 充足，出 UR 或触发 150 抽保底时 100% 产自本主题池。",
  },
  fifty_fifty_standard: {
    tag: "公开 50/50 混合 UR 池 (3–7 UR)",
    detail: "防跨包狙击：出 UR 或触发 UR 保底时 50% 出本主题 UR、50% 出全库常驻 UR，保底正常累计。",
  },
  cap_ssr: {
    tag: "SSR 封顶池 (<3 UR · 冻结 UR 保底)",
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
