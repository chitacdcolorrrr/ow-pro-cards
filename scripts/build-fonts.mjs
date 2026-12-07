#!/usr/bin/env node
// Pure Node ESM self-hosted WOFF2 subset builder (V6-A: <= 24 KB total, 0 external font requests).
// Uses local pyftsubset (fonttools[woff]) over @fontsource offline source WOFF2 packages.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "apps", "web", "public", "fonts");

const MAX_TOTAL_WOFF2_BYTES = 24 * 1024; // Direction 2 V6-A target <= 24 KB (CI hard cap 32 KB)

const BARLOW_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+-/:.#%×· ";
const JBMONO_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-/:.#%()[]{}*_,!?=~<>|·×→←★✓— ";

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
];

function findPyftsubset() {
  const candidates = [
    path.join(process.env.HOME || "", ".local", "bin", "pyftsubset"),
    "pyftsubset",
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
    "pyftsubset not found. Install via: uv tool install 'fonttools[woff]'",
  );
}

function run() {
  const pyftsubset = findPyftsubset();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  let totalBytes = 0;
  for (const job of JOBS) {
    if (!fs.existsSync(job.src)) {
      throw new Error(`Missing source font file: ${job.src}`);
    }
    const outPath = path.join(OUT_DIR, job.name);
    execFileSync(
      pyftsubset,
      [
        job.src,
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

  console.log(
    `[build-fonts] TOTAL WOFF2 = ${(totalBytes / 1024).toFixed(2)} KB (${totalBytes} B <= 24.00 KB target)`,
  );
  if (totalBytes > MAX_TOTAL_WOFF2_BYTES) {
    throw new Error(
      `WOFF2 budget exceeded: ${totalBytes} B > ${MAX_TOTAL_WOFF2_BYTES} B (24 KB)`,
    );
  }
}

run();
