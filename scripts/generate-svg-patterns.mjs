#!/usr/bin/env node
// Pure Node ESM SVG asset generator (zero external dependencies).
// Generates:
//   1. apps/web/src/lib/assets/card-patterns.ts (24 pre-baked tactical geometric SVG backgrounds, <= 18 KB Brotli)
//   2. apps/web/src/lib/assets/brand-icons.ts   (4 original role geometric <path> icons + <600 B inline `‹ hqh` SVG + crest frames)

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

const r = (n) => Number(n.toFixed(2));

function wrapSvg(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">${body}</svg>`;
}

// Reusable architectural corner registration marks + Swiss drafting ruler ticks (V1-A / V-F6)
const CORNERS =
  `<path d="M12 24V12H24M276 12H288V24M12 396V408H24M276 408H288V396M12 105H18M12 210H20M12 315H18M282 105H288M280 210H288M282 315H288" stroke="var(--pat-ink,currentColor)" stroke-opacity=".24" stroke-width="1"/>`;

function buildPatterns() {
  const specs = [
    // 0: Topo-Arc Alpha — concentric topographic contour arcs
    {
      id: "topo-arc",
      name: "Topo-Arc Alpha",
      body: () => {
        const arcs = [];
        for (let i = 1; i <= 9; i++) {
          const rad = 28 * i;
          arcs.push(
            `<circle cx="245" cy="88" r="${rad}" stroke="var(--pat-a,currentColor)" stroke-opacity="${r(0.06 + (i % 3) * 0.04)}" stroke-width="${i % 3 === 0 ? 1.2 : 0.7}"/>`
          );
        }
        for (let i = 1; i <= 5; i++) {
          arcs.push(
            `<circle cx="48" cy="340" r="${32 * i}" stroke="var(--pat-b,currentColor)" stroke-opacity="0.09" stroke-width="0.8"/>`
          );
        }
        return CORNERS + arcs.join("");
      },
    },
    // 1: Iso-Lattice — isometric architectural grid
    {
      id: "iso-lattice",
      name: "Iso-Lattice",
      body: () => {
        const lines = [];
        for (let i = -6; i <= 12; i++) {
          const y = i * 42;
          lines.push(`M0 ${y}L300 ${y + 173}`);
          lines.push(`M300 ${y}L0 ${y + 173}`);
        }
        return (
          CORNERS +
          `<path d="${lines.join("")}" stroke="var(--pat-a,currentColor)" stroke-opacity=".1" stroke-width=".8"/>` +
          `<path d="M150 30L265 96V228L150 294L35 228V96Z" stroke="var(--pat-b,currentColor)" stroke-opacity=".2" stroke-width="1.2"/>`
        );
      },
    },
    // 2: Radar-Rings — rangefinder circles + bearing axes
    {
      id: "radar-rings",
      name: "Radar-Rings",
      body: () => {
        const circles = [36, 72, 108, 144, 180]
          .map(
            (rad, idx) =>
              `<circle cx="150" cy="190" r="${rad}" stroke="var(--pat-a,currentColor)" stroke-opacity="${idx % 2 === 0 ? 0.16 : 0.08}" stroke-width="${idx === 2 ? 1.2 : 0.7}"${idx === 3 ? ' stroke-dasharray="4 6"' : ""}/>`
          )
          .join("");
        const axes = `<path d="M150 20V380M20 190H280M45 85L255 295M255 85L45 295" stroke="var(--pat-b,currentColor)" stroke-opacity=".1" stroke-width=".7"/>`;
        return CORNERS + axes + circles;
      },
    },
    // 3: Hex-Mesh — tactical hexagonal armor grid
    {
      id: "hex-mesh",
      name: "Hex-Mesh",
      body: () => {
        const segs = [];
        const s = 26;
        const dx = s * 1.5;
        const dy = Math.sqrt(3) * s;
        for (let col = 0; col < 8; col++) {
          for (let row = 0; row < 9; row++) {
            const cx = col * dx + 14;
            const cy = row * dy + (col % 2 ? dy / 2 : 0) + 12;
            if ((col + row) % 3 === 0) continue;
            const pts = [];
            for (let k = 0; k < 6; k++) {
              const a = (Math.PI / 3) * k;
              pts.push(`${r(cx + s * 0.88 * Math.cos(a))} ${r(cy + s * 0.88 * Math.sin(a))}`);
            }
            segs.push(`M${pts[0]}L${pts.slice(1).join("L")}Z`);
          }
        }
        return (
          CORNERS +
          `<path d="${segs.join("")}" stroke="var(--pat-a,currentColor)" stroke-opacity=".12" stroke-width=".8"/>` +
          `<path d="M24 210H276" stroke="var(--pat-b,currentColor)" stroke-opacity=".2" stroke-width="1" stroke-dasharray="3 5"/>`
        );
      },
    },
    // 4: Chevron-Foil — precision 45-degree metallic foil ribs
    {
      id: "chevron-foil",
      name: "Chevron-Foil",
      body: () => {
        const chevrons = [];
        for (let y = 30; y <= 390; y += 26) {
          chevrons.push(`M24 ${y + 34}L150 ${y}L276 ${y + 34}`);
        }
        return (
          CORNERS +
          `<path d="${chevrons.join("")}" stroke="var(--pat-a,currentColor)" stroke-opacity=".13" stroke-width="1"/>` +
          `<path d="M150 28V392" stroke="var(--pat-b,currentColor)" stroke-opacity=".18" stroke-width=".9"/>`
        );
      },
    },
    // 5: Blueprint-Cross — architectural crosshairs + vernier ticks
    {
      id: "blueprint-cross",
      name: "Blueprint-Cross",
      body: () => {
        const marks = [];
        for (let x = 36; x <= 264; x += 38) {
          for (let y = 42; y <= 378; y += 42) {
            marks.push(`M${x - 4} ${y}H${x + 4}M${x} ${y - 4}V${y + 4}`);
          }
        }
        return (
          CORNERS +
          `<path d="${marks.join("")}" stroke="var(--pat-ink,currentColor)" stroke-opacity=".16" stroke-width=".9"/>` +
          `<rect x="28" y="32" width="244" height="356" stroke="var(--pat-a,currentColor)" stroke-opacity=".14" stroke-width="1"/>`
        );
      },
    },
    // 6: Orbital-Sweep — payload elliptical trajectories
    {
      id: "orbital-sweep",
      name: "Orbital-Sweep",
      body: () => {
        const els = [
          `<ellipse cx="150" cy="196" rx="126" ry="52" transform="rotate(-28 150 196)" stroke="var(--pat-a,currentColor)" stroke-opacity=".18" stroke-width="1.1"/>`,
          `<ellipse cx="150" cy="196" rx="126" ry="52" transform="rotate(28 150 196)" stroke="var(--pat-b,currentColor)" stroke-opacity=".15" stroke-width="1"/>`,
          `<ellipse cx="150" cy="196" rx="88" ry="138" stroke="var(--pat-a,currentColor)" stroke-opacity=".1" stroke-width=".8" stroke-dasharray="5 5"/>`,
          `<circle cx="150" cy="196" r="18" stroke="var(--pat-b,currentColor)" stroke-opacity=".22" stroke-width="1.2"/>`,
          `<circle cx="238" cy="136" r="3.5" fill="var(--pat-a,currentColor)" fill-opacity=".28"/>`,
          `<circle cx="62" cy="256" r="3.5" fill="var(--pat-b,currentColor)" fill-opacity=".28"/>`,
        ];
        return CORNERS + els.join("");
      },
    },
    // 7: Prism-Facets — angular crystal facet triangulation
    {
      id: "prism-facets",
      name: "Prism-Facets",
      body: () => {
        const p =
          "M0 95L110 42L215 118L300 68M0 240L95 162L215 118L268 252L300 220M0 365L130 296L268 252L300 375M110 42L95 162L130 296L215 118";
        return (
          CORNERS +
          `<polygon points="110,42 215,118 95,162" fill="var(--pat-a,currentColor)" fill-opacity=".07"/>` +
          `<polygon points="215,118 268,252 130,296" fill="var(--pat-b,currentColor)" fill-opacity=".06"/>` +
          `<path d="${p}" stroke="var(--pat-a,currentColor)" stroke-opacity=".18" stroke-width="1"/>`
        );
      },
    },
    // 8: Circuit-Trace — orthogonal tactical bus lines + nodes
    {
      id: "circuit-trace",
      name: "Circuit-Trace",
      body: () => {
        const bus =
          "M24 72H96L122 98H224M276 138H192L166 164H64M24 236H118L144 262H268M276 320H180L154 346H44M96 72V188M192 138V296";
        const nodes = [
          [224, 98],
          [64, 164],
          [268, 262],
          [44, 346],
          [96, 188],
          [192, 296],
        ]
          .map(
            ([x, y]) =>
              `<circle cx="${x}" cy="${y}" r="3" stroke="var(--pat-b,currentColor)" stroke-opacity=".3" stroke-width="1.2"/>`
          )
          .join("");
        return (
          CORNERS +
          `<path d="${bus}" stroke="var(--pat-a,currentColor)" stroke-opacity=".16" stroke-width="1"/>` +
          nodes
        );
      },
    },
    // 9: Iso-Diamond — layered diamond tessellation
    {
      id: "iso-diamond",
      name: "Iso-Diamond",
      body: () => {
        const ds = [];
        for (let x = 30; x <= 270; x += 60) {
          for (let y = 40; y <= 380; y += 68) {
            ds.push(`M${x} ${y - 24}L${x + 22} ${y}L${x} ${y + 24}L${x - 22} ${y}Z`);
          }
        }
        return (
          CORNERS +
          `<path d="${ds.join("")}" stroke="var(--pat-a,currentColor)" stroke-opacity=".12" stroke-width=".85"/>` +
          `<path d="M150 48L252 210L150 372L48 210Z" stroke="var(--pat-b,currentColor)" stroke-opacity=".18" stroke-width="1.2"/>`
        );
      },
    },
    // 10: Sonar-Sector — quadrant radar sweep arcs + degree ticks
    {
      id: "sonar-sector",
      name: "Sonar-Sector",
      body: () => {
        const arcs = [60, 110, 160, 210, 260]
          .map(
            (rad, idx) =>
              `<path d="M26 ${394 - rad}A${rad} ${rad} 0 0 1 ${26 + rad} 394" stroke="var(--pat-a,currentColor)" stroke-opacity="${idx % 2 === 0 ? 0.18 : 0.1}" stroke-width="1"/>`
          )
          .join("");
        const rays = [15, 30, 45, 60, 75]
          .map((deg) => {
            const a = (deg * Math.PI) / 180;
            return `M26 394L${r(26 + 275 * Math.cos(a))} ${r(394 - 275 * Math.sin(a))}`;
          })
          .join("");
        return (
          CORNERS +
          `<path d="${rays}" stroke="var(--pat-b,currentColor)" stroke-opacity=".11" stroke-width=".75"/>` +
          arcs
        );
      },
    },
    // 11: Architectural-Louvers — stepped horizontal drafting louvers
    {
      id: "arch-louvers",
      name: "Architectural-Louvers",
      body: () => {
        const lines = [];
        for (let y = 36; y <= 384; y += 14) {
          const inset = y % 56 === 0 ? 20 : 42;
          lines.push(`M${inset} ${y}H${300 - inset}`);
        }
        return (
          CORNERS +
          `<path d="${lines.join("")}" stroke="var(--pat-a,currentColor)" stroke-opacity=".12" stroke-width=".8"/>` +
          `<path d="M42 28V392M258 28V392" stroke="var(--pat-b,currentColor)" stroke-opacity=".18" stroke-width="1"/>`
        );
      },
    },
    // 12: Tri-Grid — equiangular triangulation mesh
    {
      id: "tri-grid",
      name: "Tri-Grid",
      body: () => {
        const lines = [];
        for (let y = 30; y <= 390; y += 45) {
          lines.push(`M16 ${y}H284`);
        }
        for (let x = -120; x <= 360; x += 52) {
          lines.push(`M${x} 30L${x + 180} 390`);
          lines.push(`M${x + 180} 30L${x} 390`);
        }
        return (
          CORNERS +
          `<path d="${lines.join("")}" stroke="var(--pat-a,currentColor)" stroke-opacity=".09" stroke-width=".75"/>`
        );
      },
    },
    // 13: Telemetry-Wave — dual harmonic oscilloscope bands
    {
      id: "telemetry-wave",
      name: "Telemetry-Wave",
      body: () => {
        const wave = (y0, amp, phase) => {
          const pts = [];
          for (let x = 16; x <= 284; x += 12) {
            const y = y0 + Math.sin((x / 268) * Math.PI * 4 + phase) * amp;
            pts.push(`${x} ${r(y)}`);
          }
          return `M${pts[0]}L${pts.slice(1).join("L")}`;
        };
        return (
          CORNERS +
          `<path d="${wave(128, 22, 0)}" stroke="var(--pat-a,currentColor)" stroke-opacity=".22" stroke-width="1.2"/>` +
          `<path d="${wave(128, 12, 1.4)}" stroke="var(--pat-b,currentColor)" stroke-opacity=".15" stroke-width=".9"/>` +
          `<path d="${wave(278, 26, 0.7)}" stroke="var(--pat-a,currentColor)" stroke-opacity=".2" stroke-width="1.2"/>` +
          `<path d="${wave(278, 14, 2.3)}" stroke="var(--pat-b,currentColor)" stroke-opacity=".14" stroke-width=".9"/>` +
          `<path d="M16 128H284M16 278H284" stroke="var(--pat-ink,currentColor)" stroke-opacity=".12" stroke-width=".7" stroke-dasharray="3 4"/>`
        );
      },
    },
    // 14: Citadel-Shield — nested chamfered octagonal contours
    {
      id: "citadel-shield",
      name: "Citadel-Shield",
      body: () => {
        const oct = (w, h, c) => {
          const x1 = 150 - w / 2;
          const x2 = 150 + w / 2;
          const y1 = 210 - h / 2;
          const y2 = 210 + h / 2;
          return `M${x1 + c} ${y1}H${x2 - c}L${x2} ${y1 + c}V${y2 - c}L${x2 - c} ${y2}H${x1 + c}L${x1} ${y2 - c}V${y1 + c}Z`;
        };
        return (
          CORNERS +
          [
            [248, 344, 28],
            [208, 290, 24],
            [168, 236, 20],
            [128, 182, 16],
            [88, 128, 12],
          ]
            .map(
              ([w, h, c], i) =>
                `<path d="${oct(w, h, c)}" stroke="${i % 2 === 0 ? "var(--pat-a,currentColor)" : "var(--pat-b,currentColor)"}" stroke-opacity="${r(0.18 - i * 0.02)}" stroke-width="1"/>`
            )
            .join("")
        );
      },
    },
    // 15: Diagonal-Hatch — micro-engraved architectural hatching
    {
      id: "diagonal-hatch",
      name: "Diagonal-Hatch",
      body: () => {
        const lines = [];
        for (let d = -260; d <= 420; d += 18) {
          lines.push(`M${Math.max(18, d)} ${Math.max(18, 18 - d)}L${Math.min(282, d + 384)} ${Math.min(402, 402 - d)}`);
        }
        return (
          CORNERS +
          `<path d="${lines.join("")}" stroke="var(--pat-a,currentColor)" stroke-opacity=".1" stroke-width=".8"/>` +
          `<path d="M28 60L272 60M28 360L272 360" stroke="var(--pat-b,currentColor)" stroke-opacity=".2" stroke-width="1.2"/>`
        );
      },
    },
    // 16: Star-Compass — eight-point bearing compass
    {
      id: "star-compass",
      name: "Star-Compass",
      body: () => {
        const pts = [];
        for (let i = 0; i < 16; i++) {
          const rad = i % 2 === 0 ? 116 : 38;
          const a = (i * Math.PI) / 8 - Math.PI / 2;
          pts.push(`${r(150 + rad * Math.cos(a))} ${r(196 + rad * Math.sin(a))}`);
        }
        return (
          CORNERS +
          `<path d="M${pts[0]}L${pts.slice(1).join("L")}Z" stroke="var(--pat-a,currentColor)" stroke-opacity=".18" stroke-width="1"/>` +
          `<circle cx="150" cy="196" r="118" stroke="var(--pat-b,currentColor)" stroke-opacity=".14" stroke-width=".9" stroke-dasharray="2 6"/>` +
          `<circle cx="150" cy="196" r="64" stroke="var(--pat-a,currentColor)" stroke-opacity=".12" stroke-width=".8"/>`
        );
      },
    },
    // 17: Iso-Cubes — subtle isometric architectural blocks
    {
      id: "iso-cubes",
      name: "Iso-Cubes",
      body: () => {
        const cubes = [];
        const centers = [
          [75, 108],
          [225, 108],
          [150, 174],
          [75, 240],
          [225, 240],
          [150, 306],
        ];
        for (const [cx, cy] of centers) {
          cubes.push(
            `M${cx} ${cy - 32}L${cx + 28} ${cy - 16}V${cy + 16}L${cx} ${cy + 32}L${cx - 28} ${cy + 16}V${cy - 16}Z` +
              `M${cx} ${cy}V${cy + 32}M${cx} ${cy}L${cx + 28} ${cy - 16}M${cx} ${cy}L${cx - 28} ${cy - 16}`
          );
        }
        return (
          CORNERS +
          `<path d="${cubes.join("")}" stroke="var(--pat-a,currentColor)" stroke-opacity=".15" stroke-width=".95"/>`
        );
      },
    },
    // 18: Meridian-Globe — latitude/longitude projection curves
    {
      id: "meridian-globe",
      name: "Meridian-Globe",
      body: () => {
        const meridians = [24, 58, 92, 120]
          .map(
            (rx) =>
              `<ellipse cx="150" cy="210" rx="${rx}" ry="140" stroke="var(--pat-a,currentColor)" stroke-opacity=".13" stroke-width=".85"/>`
          )
          .join("");
        const parallels = [105, 155, 210, 265, 315]
          .map(
            (y) =>
              `<path d="M30 ${y}Q150 ${y + (y < 210 ? -18 : y > 210 ? 18 : 0)} 270 ${y}" stroke="var(--pat-b,currentColor)" stroke-opacity=".14" stroke-width=".85"/>`
          )
          .join("");
        return CORNERS + meridians + parallels;
      },
    },
    // 19: Rail-Vernier — parallel payload rails + calibrated scale ticks
    {
      id: "rail-vernier",
      name: "Rail-Vernier",
      body: () => {
        const ticks = [];
        for (let y = 36; y <= 384; y += 12) {
          const len = y % 48 === 0 ? 16 : 8;
          ticks.push(`M34 ${y}H${34 + len}M${266 - len} ${y}H266`);
        }
        return (
          CORNERS +
          `<path d="M34 30V390M266 30V390M116 30V390M184 30V390" stroke="var(--pat-a,currentColor)" stroke-opacity=".14" stroke-width="1"/>` +
          `<path d="${ticks.join("")}" stroke="var(--pat-b,currentColor)" stroke-opacity=".22" stroke-width=".9"/>`
        );
      },
    },
    // 20: Vortex-Arcs — counter-rotating segmented arcs
    {
      id: "vortex-arcs",
      name: "Vortex-Arcs",
      body: () => {
        const rings = [38, 66, 94, 122, 150, 178]
          .map((rad, i) => {
            const dash = `${r(rad * 0.85)} ${r(rad * 0.45)}`;
            return `<circle cx="150" cy="205" r="${rad}" stroke="${i % 2 === 0 ? "var(--pat-a,currentColor)" : "var(--pat-b,currentColor)"}" stroke-opacity="${r(0.18 - i * 0.015)}" stroke-width="${i % 2 === 0 ? 1.4 : 0.9}" stroke-dasharray="${dash}" transform="rotate(${i * 37} 150 205)"/>`;
          })
          .join("");
        return CORNERS + rings;
      },
    },
    // 21: Step-Contour — stepped elevation terraces
    {
      id: "step-contour",
      name: "Step-Contour",
      body: () => {
        const steps = [];
        for (let i = 0; i < 9; i++) {
          const y = 52 + i * 38;
          const x = 68 + ((i * 29) % 140);
          steps.push(`M20 ${y}H${x}L${x + 22} ${y - 14}H280`);
        }
        return (
          CORNERS +
          `<path d="${steps.join("")}" stroke="var(--pat-a,currentColor)" stroke-opacity=".15" stroke-width=".95"/>`
        );
      },
    },
    // 22: Prism-Rays — off-center drafting rays + horizon
    {
      id: "prism-rays",
      name: "Prism-Rays",
      body: () => {
        const rays = [];
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          rays.push(`M240 84L${r(240 + 420 * Math.cos(a))} ${r(84 + 420 * Math.sin(a))}`);
        }
        return (
          CORNERS +
          `<path d="${rays.join("")}" stroke="var(--pat-a,currentColor)" stroke-opacity=".11" stroke-width=".85"/>` +
          `<circle cx="240" cy="84" r="24" stroke="var(--pat-b,currentColor)" stroke-opacity=".22" stroke-width="1.1"/>` +
          `<path d="M18 286H282" stroke="var(--pat-b,currentColor)" stroke-opacity=".18" stroke-width="1"/>`
        );
      },
    },
    // 23: Monolith-Grid — Swiss architectural golden-ratio drafting grid
    {
      id: "monolith-grid",
      name: "Monolith-Grid",
      body: () => {
        const grid =
          "M18 106H282M18 260H282M18 344H282M96 20V400M186 20V400M244 20V400";
        return (
          CORNERS +
          `<rect x="96" y="106" width="90" height="154" fill="var(--pat-a,currentColor)" fill-opacity=".05"/>` +
          `<path d="${grid}" stroke="var(--pat-ink,currentColor)" stroke-opacity=".13" stroke-width=".85"/>` +
          `<path d="M96 106L186 260M186 106L96 260" stroke="var(--pat-b,currentColor)" stroke-opacity=".16" stroke-width=".9"/>`
        );
      },
    },
  ];

  return specs.map((spec, seed) => ({
    seed,
    id: spec.id,
    name: spec.name,
    svg: wrapSvg(spec.body()),
  }));
}

// 4 Original Minimalist Role Geometric Icons (Zero Blizzard art/icons; WCAG AA >= 4.9:1 on #F5F2EB)
const ROLE_ICONS = {
  TANK: {
    label: "重装",
    shortLabel: "TANK",
    color: "#1D4ED8",
    viewBox: "0 0 24 24",
    paths: [
      "M12 2.5L4.5 5.6V11.8C4.5 16.5 7.7 20.1 12 21.6C16.3 20.1 19.5 16.5 19.5 11.8V5.6L12 2.5Z",
      "M12 6.2V17.4",
    ],
  },
  DAMAGE: {
    label: "输出",
    shortLabel: "DMG",
    color: "#B91C1C",
    viewBox: "0 0 24 24",
    paths: [
      "M12 3L20.5 18.5H3.5L12 3Z",
      "M12 9.2L15.4 15.5H8.6L12 9.2Z",
    ],
  },
  SUPPORT: {
    label: "支援",
    shortLabel: "SUP",
    color: "#047857",
    viewBox: "0 0 24 24",
    paths: [
      "M9.4 3.5H14.6V9.4H20.5V14.6H14.6V20.5H9.4V14.6H3.5V9.4H9.4V3.5Z",
    ],
  },
  FLEX: {
    label: "全能",
    shortLabel: "FLEX",
    color: "#9A3412",
    viewBox: "0 0 24 24",
    paths: [
      "M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z",
      "M12 7.5L16.5 12L12 16.5L7.5 12L12 7.5Z",
    ],
  },
};

// <600 B inline `<svg>` `‹ hqh` return-navigation wordmark.
// Hand-crafted rounded Bezier strokes faithful to AH's Gaegu 700 lowercase `hqh` (0 external fonts).
const HQH_RETURN_MARK_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 68 28" width="68" height="28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
  `<path d="M9.5 7.5L4.5 14l5 6.5" stroke-width="2.1"/>` +
  `<path d="M18.5 5.5c-.4 5.2-.5 10.6-.2 15.8m.1-5.8c1.9-3.1 6.7-3.4 7.7.4.5 1.8.4 3.7.5 5.4M42 13.8c-1.8-2.4-6.4-2.2-7.8.6-1.3 2.6-.1 6.3 2.9 6.6 2.5.2 4.3-1.6 4.9-3.9m.2-4.6c-.2 4.7-.1 9.5.3 13.2M50 5.5c-.3 5.2-.4 10.6-.1 15.8m.1-5.8c1.9-3.1 6.7-3.4 7.7.4.5 1.8.4 3.7.5 5.4" stroke-width="2.5"/>` +
  `</svg>`;

const HQH_WORDMARK_ONLY_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 52 28" width="52" height="28" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
  `<path d="M6.5 5.5c-.4 5.2-.5 10.6-.2 15.8m.1-5.8c1.9-3.1 6.7-3.4 7.7.4.5 1.8.4 3.7.5 5.4M30 13.8c-1.8-2.4-6.4-2.2-7.8.6-1.3 2.6-.1 6.3 2.9 6.6 2.5.2 4.3-1.6 4.9-3.9m.2-4.6c-.2 4.7-.1 9.5.3 13.2M38 5.5c-.3 5.2-.4 10.6-.1 15.8m.1-5.8c1.9-3.1 6.7-3.4 7.7.4.5 1.8.4 3.7.5 5.4"/>` +
  `</svg>`;

// Pure geometric crest frames for programmatic 2-4 char team monograms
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

  // Validate <= 18 KB Brotli for all 24 SVG patterns
  const rawSvgBundle = Buffer.from(patterns.map((p) => p.svg).join("\n"), "utf8");
  const svgBundleBrotli = zlib.brotliCompressSync(rawSvgBundle, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
    },
  });

  const patternsTs = `// Auto-generated by scripts/generate-svg-patterns.mjs — do not edit manually.
// 24 pre-baked architectural/tactical geometric SVG card patterns (zero external URLs).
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
              `<path d="${d}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`
          )
          .join("") +
        `</svg>`,
    ])
  );

  const brandIconsTs = `// Auto-generated by scripts/generate-svg-patterns.mjs — do not edit manually.
// Original minimalist role geometric icons, <600 B inline \`‹ hqh\` return wordmark, and geometric team crest frames.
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

/** Pure geometric frame paths (viewBox 0 0 48 48) for programmatic 2-4 letter team monogram crests. */
export const TEAM_CREST_SHAPES = ${JSON.stringify(TEAM_CREST_SHAPES, null, 2)} as const;

export type TeamCrestShape = keyof typeof TEAM_CREST_SHAPES;
`;

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(PATTERNS_OUT, patternsTs, "utf8");
  fs.writeFileSync(ICONS_OUT, brandIconsTs, "utf8");

  console.log(`[generate-svg-patterns] OK`);
  console.log(
    `  24 SVG patterns   raw=${rawSvgBundle.length} B (${(rawSvgBundle.length / 1024).toFixed(2)} KB) | brotli=${svgBundleBrotli.length} B (${(svgBundleBrotli.length / 1024).toFixed(2)} KB <= 18.00 KB)`
  );
  console.log(
    `  card-patterns.ts  raw=${Buffer.byteLength(patternsTs, "utf8")} B | brotli=${patternsTsBrotli.length} B (${(patternsTsBrotli.length / 1024).toFixed(2)} KB <= 18.00 KB)`
  );
  console.log(
    `  HQH_RETURN_MARK   raw=${hqhBytes} B (< 600 B) | Role icons: ${Object.keys(ROLE_ICONS).join(", ")}`
  );
}

generate();
