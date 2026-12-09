#!/usr/bin/env node
// Pure Node ESM self-hosted WOFF2 subset builder (<= 32 KB CI hard cap, 0 external font requests).
// Uses local pyftsubset + fonttools varLib.instancer over offline @fontsource & scripts/vendor-fonts WOFF2s.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "apps", "web", "public", "fonts");

const MAX_TOTAL_WOFF2_BYTES = 32 * 1024; // CI hard cap 32 KB across all 5 WOFF2 weights

const SPANISH_DIACRITICS = "áéíóúüñÁÉÍÓÚÜÑ¿¡ºçöëäïã";

const BARLOW_CHARS =
  `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-/:.#%×·_'!?&() ${SPANISH_DIACRITICS}`;
const JBMONO_CHARS =
  `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-/:.#%()[]{}*_,!?=~<>|·×→←★✓—– ${SPANISH_DIACRITICS}`;
const SYNE_CHARS =
  `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-/:.#%()[]_·!?&'"– ${SPANISH_DIACRITICS}`;
const GROTESK_CHARS =
  `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-/:.#%()[]_·!?&'"– ${SPANISH_DIACRITICS}`;

const JOBS = [
  {
    name: "barlow-condensed-800.woff2",
    src: path.join(
      ROOT,
      "node_modules",
      "@fontsource",
      "barlow-condensed",
      "files",
      "barlow-condensed-latin-800-normal.woff2",
    ),
    text: BARLOW_CHARS,
  },
  {
    name: "jetbrains-mono-500.woff2",
    src: path.join(
      ROOT,
      "node_modules",
      "@fontsource",
      "jetbrains-mono",
      "files",
      "jetbrains-mono-latin-500-normal.woff2",
    ),
    text: JBMONO_CHARS,
  },
  {
    name: "jetbrains-mono-700.woff2",
    src: path.join(
      ROOT,
      "node_modules",
      "@fontsource",
      "jetbrains-mono",
      "files",
      "jetbrains-mono-latin-700-normal.woff2",
    ),
    text: JBMONO_CHARS,
  },
  {
    name: "syne-800.woff2",
    src: path.join(ROOT, "scripts", "vendor-fonts", "syne-latin-var.woff2"),
    text: SYNE_CHARS,
    instanceAxis: "wght=800",
  },
  {
    name: "space-grotesk-700.woff2",
    src: path.join(ROOT, "scripts", "vendor-fonts", "space-grotesk-latin-var.woff2"),
    text: GROTESK_CHARS,
    instanceAxis: "wght=700",
  },
];

function findBin(name) {
  const candidates = [
    path.join(process.env.HOME || "", ".local", "bin", name),
    name,
  ];
  for (const bin of candidates) {
    try {
      execFileSync(bin, ["--help"], { stdio: "ignore" });
      return bin;
    } catch {
      // try next
    }
  }
  throw new Error(
    `${name} not found. Install via: uv tool install 'fonttools[woff]'`,
  );
}

function run() {
  const pyftsubset = findBin("pyftsubset");
  const fonttools = findBin("fonttools");
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ow-fonts-"));

  let totalBytes = 0;
  try {
    for (const job of JOBS) {
      if (!fs.existsSync(job.src)) {
        throw new Error(`Missing source font file: ${job.src}`);
      }
      let subsetInput = job.src;
      if (job.instanceAxis) {
        const instPath = path.join(tmpDir, `inst-${job.name}`);
        execFileSync(
          fonttools,
          ["varLib.instancer", job.src, job.instanceAxis, "-o", instPath],
          { stdio: "inherit" },
        );
        subsetInput = instPath;
      }
      const outPath = path.join(OUT_DIR, job.name);
      execFileSync(
        pyftsubset,
        [
          subsetInput,
          `--text=${job.text}`,
          "--flavor=woff2",
          "--layout-features=tnum,lnum",
          "--no-hinting",
          "--desubroutinize",
          `--output-file=${outPath}`,
        ],
        { stdio: "inherit" },
      );
      const sz = fs.statSync(outPath).size;
      totalBytes += sz;
      console.log(
        `[build-fonts] ${job.name.padEnd(28)} ${(sz / 1024).toFixed(2)} KB (${sz} B)`,
      );
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log(
    `[build-fonts] TOTAL WOFF2 = ${(totalBytes / 1024).toFixed(2)} KB (${totalBytes} B <= 32.00 KB cap)`,
  );
  if (totalBytes > MAX_TOTAL_WOFF2_BYTES) {
    throw new Error(
      `WOFF2 budget exceeded: ${totalBytes} B > ${MAX_TOTAL_WOFF2_BYTES} B (32 KB)`,
    );
  }
}

run();
