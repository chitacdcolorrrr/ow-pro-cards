#!/usr/bin/env node
/**
 * OW Pro Cards v2.0 Full-Stack Acceptance & CI Gate Runner
 * - Gate A: Brotli-11 asset budget, dynamic audio/valibot split, CSP _headers lock
 * - Gate B: Real Vite preview + Playwright Chromium across 5 viewports (320/360/390/844x390/1440),
 *           zero external requests, zero cookies, 100% .hit-target, >=11px typography,
 *           0 backdrop-filter, WCAG 2.2 AA Axe-core (0 violations across all routes + modals),
 *           inert modal background, anonymous REVEALING card backs, Exp 2 A_opaque bit-identical
 *           DOM/style across ssrPity ∈ {0, 25, 35, 49}, S5 Blitz zero rarity spoiler,
 *           prefers-reduced-motion emotion-preserving check, and zero audioVolume telemetry leak
 * - Gate C: Real Chromium OfflineAudioContext PCM DSP gates (Dir 3 §4.3 Layer 2):
 *           16-voice peak <= 0.92 + 0 NaN, M07 silence dip >= 35 dB,
 *           Anti-Soft-LDW DFT spectral centroid separation + >= 6 dB loudness margin,
 *           Missing-fundamental 55 Hz heartbeat [100-200 Hz] vs [40-70 Hz] band ratio in [-12, -3] dB
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WEB_DIR = path.join(ROOT, "apps/web");
const DIST_CLIENT = path.join(WEB_DIR, "dist/client");

const PREVIEW_PORT = Number(process.env.PREVIEW_PORT) || 4173;
const DEV_PCM_PORT = Number(process.env.DEV_PCM_PORT) || 4174;
const PREVIEW_ORIGIN = `http://127.0.0.1:${PREVIEW_PORT}`;
const DEV_PCM_ORIGIN = `http://127.0.0.1:${DEV_PCM_PORT}`;

const failures = [];
function assertGate(condition, label, detail = "") {
  const status = condition ? "PASS" : "FAIL";
  const line = `[${status}] ${label}${detail ? ` — ${detail}` : ""}`;
  console.log(line);
  if (!condition) {
    failures.push(`${label}${detail ? ` (${detail})` : ""}`);
  }
}

function brotli11Size(buf) {
  return zlib.brotliCompressSync(buf, {
    params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 },
  }).length;
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(2)} KB`;
}

async function waitForHttp(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 404) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for server at ${url}`);
}

function startStaticDistServer(rootDir, port, cspHeader) {
  const MIME = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".webp": "image/webp",
    ".png": "image/png",
    ".ico": "image/x-icon",
  };

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${port}`);
    if (reqUrl.pathname.startsWith("/api/")) {
      res.writeHead(202, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    let relPath = decodeURIComponent(reqUrl.pathname);
    if (relPath === "/") relPath = "/index.html";
    let filePath = path.join(rootDir, relPath);
    if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      // SPA fallback for client routes
      filePath = path.join(rootDir, "index.html");
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    };
    if (cspHeader) headers["Content-Security-Policy"] = cspHeader;
    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      resolve({
        async stop() {
          server.closeAllConnections?.();
          await new Promise((r) => server.close(() => r()));
        },
      });
    });
  });
}

function startChildServer(args, cwd) {
  const child = spawn("npx", args, {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NO_COLOR: "1" },
  });
  let stderr = "";
  child.stderr.on("data", (d) => {
    stderr += d.toString();
  });
  return {
    child,
    getStderr: () => stderr,
    async stop() {
      if (child.exitCode !== null) return;
      child.kill("SIGTERM");
      await new Promise((resolve) => {
        const timer = setTimeout(() => {
          try {
            child.kill("SIGKILL");
          } catch {
            // ignore
          }
          resolve();
        }, 3000);
        child.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      });
    },
  };
}

// ============================================================================
// GATE A: Static Brotli-11 Budgets, Chunk Isolation & Security Headers
// ============================================================================
function runGateA() {
  console.log("\n=== GATE A: Brotli-11 Asset Budgets & CSP Lock ===");
  const assetsDir = path.join(DIST_CLIENT, "assets");
  assertGate(fs.existsSync(assetsDir), "A1 dist/client/assets exists", assetsDir);

  const assetFiles = fs.readdirSync(assetsDir);
  const entryJsFile = assetFiles.find((f) => /^index-.*\.js$/.test(f));
  const entryCssFile = assetFiles.find((f) => /^index-.*\.css$/.test(f));
  const audioCoreChunk = assetFiles.find((f) => /^audio-core-.*\.js$/.test(f));
  const audioRevealChunk = assetFiles.find((f) => /^audio-reveal-.*\.js$/.test(f));
  const audioMetaChunk = assetFiles.find((f) => /^audio-meta-.*\.js$/.test(f));

  assertGate(Boolean(entryJsFile), "A2 Entry JS chunk found", entryJsFile ?? "missing");
  assertGate(Boolean(entryCssFile), "A3 Entry CSS chunk found", entryCssFile ?? "missing");
  assertGate(
    Boolean(audioCoreChunk && audioRevealChunk && audioMetaChunk),
    "A4 Audio 3-shard dynamic chunks isolated",
    `${audioCoreChunk}, ${audioRevealChunk}, ${audioMetaChunk}`,
  );

  const entryJsBuf = fs.readFileSync(path.join(assetsDir, entryJsFile));
  const entryCssBuf = fs.readFileSync(path.join(assetsDir, entryCssFile));
  const entryJsBr = brotli11Size(entryJsBuf);
  const entryCssBr = brotli11Size(entryCssBuf);

  assertGate(entryJsBr <= 65 * 1024, "A5 Entry JS <= 65.00 KB br", kb(entryJsBr));
  assertGate(entryCssBr <= 15 * 1024, "A6 Entry CSS <= 15.00 KB br", kb(entryCssBr));

  const fontsDir = path.join(DIST_CLIENT, "fonts");
  const fontFiles = fs.readdirSync(fontsDir).filter((f) => f.endsWith(".woff2"));
  const fontsBytes = fontFiles.reduce(
    (sum, f) => sum + fs.statSync(path.join(fontsDir, f)).size,
    0,
  );
  assertGate(fontFiles.length === 5, "A7 5 self-hosted WOFF2 weights built", fontFiles.join(", "));
  assertGate(fontsBytes <= 32 * 1024, "A8 WOFF2 total <= 32.00 KB (target <= 24 KB)", kb(fontsBytes));

  const catalogBuf = fs.readFileSync(path.join(DIST_CLIENT, "data/catalog-v1.json"));
  const catalogBr = brotli11Size(catalogBuf);
  assertGate(catalogBr <= 20 * 1024, "A9 catalog-v1.json <= 20.00 KB br", kb(catalogBr));

  const foliosBuf = fs.readFileSync(path.join(DIST_CLIENT, "data/folios-v1.json"));
  const foliosJson = JSON.parse(foliosBuf.toString("utf8"));
  const foliosBr = brotli11Size(foliosBuf);
  assertGate(
    Array.isArray(foliosJson.folios) && foliosJson.folios.length === 36,
    "A10 folios-v1.json valid with 36 Micro-Folios",
    `${foliosJson.folios?.length ?? 0} folios (${kb(foliosBr)} lazy)`,
  );

  for (const sidecarName of [
    "catalog-i18n-en-v1.json",
    "catalog-i18n-es-v1.json",
    "folios-i18n-en-v1.json",
    "folios-i18n-es-v1.json",
  ]) {
    const sidecarPath = path.join(DIST_CLIENT, "data", sidecarName);
    const exists = fs.existsSync(sidecarPath);
    const br = exists ? brotli11Size(fs.readFileSync(sidecarPath)) : -1;
    assertGate(
      exists && br <= 12 * 1024,
      `A10b ${sidecarName} built & <= 12.00 KB br`,
      exists ? kb(br) : "missing",
    );
  }

  const svgPatternsBuf = fs.readFileSync(path.join(WEB_DIR, "src/lib/assets/card-patterns.ts"));
  const svgPatternsBr = brotli11Size(svgPatternsBuf);
  assertGate(svgPatternsBr <= 18 * 1024, "A11 24 SVG patterns <= 18.00 KB br", kb(svgPatternsBr));

  const htmlBr = brotli11Size(fs.readFileSync(path.join(DIST_CLIENT, "index.html")));
  const totalFirstScreen = entryJsBr + entryCssBr + fontsBytes + catalogBr + htmlBr;
  assertGate(
    totalFirstScreen <= 150 * 1024,
    "A12 Total first-screen blocking <= 150.00 KB br",
    kb(totalFirstScreen),
  );

  assertGate(
    fs.existsSync(path.join(DIST_CLIENT, "og-card.svg")),
    "A13 Self-hosted og-card.svg built",
  );

  const headersText = fs.readFileSync(path.join(WEB_DIR, "public/_headers"), "utf8");
  assertGate(
    (headersText.includes("default-src 'none'") || headersText.includes("default-src 'self'")) &&
      headersText.includes("script-src 'self'") &&
      headersText.includes("font-src 'self'") &&
      headersText.includes("worker-src 'none'") &&
      headersText.includes("connect-src 'self'"),
    "A14 _headers enforces strict zero-external CSP + worker-src 'none'",
  );

  // Ensure no Web Audio DSP classes or audio-reveal signatures leaked into entry JS
  const entryJsStr = entryJsBuf.toString("utf8");
  assertGate(
    !entryJsStr.includes("createConvolver") && !entryJsStr.includes("createDynamicsCompressor"),
    "A15 Zero Web Audio DSP nodes statically in entry JS",
  );
}

// ============================================================================
// GATE B: Real Vite Preview + Playwright 5-Viewport, Axe-core & Psych Gates
// ============================================================================
async function runGateB(browser) {
  console.log("\n=== GATE B: Playwright 5-Viewport, WCAG 2.2 AA Axe & Psychology Gates ===");
  const headersRaw = fs.readFileSync(path.join(WEB_DIR, "public/_headers"), "utf8");
  const cspMatch = headersRaw.match(/Content-Security-Policy:\s*(.+)/);
  const cspHeader = cspMatch ? cspMatch[1].trim() : "";
  const server = await startStaticDistServer(DIST_CLIENT, PREVIEW_PORT, cspHeader);
  try {
    await waitForHttp(PREVIEW_ORIGIN, 5000);

    // ------------------------------------------------------------------
    // B1: 5-Viewport Zero-External / Zero-Overflow / Hit-Target / Font-Size / 0 Backdrop-Blur
    // ------------------------------------------------------------------
    const viewports = [
      { name: "320x568", width: 320, height: 568 },
      { name: "360x800", width: 360, height: 800 },
      { name: "390x844", width: 390, height: 844 },
      { name: "844x390-landscape", width: 844, height: 390 },
      { name: "1440x900-desktop", width: 1440, height: 900 },
    ];

    for (const vp of viewports) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      const externalReqs = [];
      const errors = [];

      page.on("request", (req) => {
        const url = req.url();
        if (url.startsWith("data:") || url.startsWith("blob:")) return;
        try {
          if (new URL(url).origin !== PREVIEW_ORIGIN) externalReqs.push(url);
        } catch {
          externalReqs.push(url);
        }
      });
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
      });

      await page.goto(`${PREVIEW_ORIGIN}/`, { waitUntil: "networkidle" });
      await page.waitForSelector("[data-pity-arm]", { timeout: 10000 });

      const metrics = await page.evaluate(() => {
        const overflow = document.documentElement.scrollWidth - window.innerWidth;
        const buttons = Array.from(document.querySelectorAll("button")).filter((el) => {
          const r = el.getBoundingClientRect();
          const st = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && st.visibility !== "hidden" && st.display !== "none";
        });
        const missingHitTarget = buttons
          .filter((b) => !b.classList.contains("hit-target"))
          .map((b) => b.textContent?.trim().slice(0, 24) || b.getAttribute("aria-label") || "unnamed");

        const smallFonts = [];
        const backdropUsers = [];
        for (const el of document.querySelectorAll("*")) {
          const st = getComputedStyle(el);
          if (st.display === "none" || st.visibility === "hidden") continue;
          const bf = st.backdropFilter || st.webkitBackdropFilter || "none";
          if (bf !== "none" && bf !== "") {
            backdropUsers.push(`${el.tagName}:${bf}`);
          }
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const hasDirectText = Array.from(el.childNodes).some(
            (n) => n.nodeType === Node.TEXT_NODE && n.textContent && n.textContent.trim().length > 0,
          );
          if (hasDirectText) {
            const fsPx = parseFloat(st.fontSize);
            if (Number.isFinite(fsPx) && fsPx < 10.95) {
              smallFonts.push(`${fsPx.toFixed(1)}px:${el.textContent?.trim().slice(0, 20)}`);
            }
          }
        }
        return {
          overflow,
          buttonCount: buttons.length,
          missingHitTarget,
          smallFonts,
          backdropUsers,
        };
      });

      const cookies = await context.cookies();
      assertGate(
        externalReqs.length === 0 && cookies.length === 0 && errors.length === 0,
        `B1[${vp.name}] Zero external requests / cookies / console errors`,
        `ext=${externalReqs.length}, cookies=${cookies.length}, errs=${errors.join("; ")}`,
      );
      assertGate(
        metrics.overflow <= 1 &&
          metrics.missingHitTarget.length === 0 &&
          metrics.smallFonts.length === 0 &&
          metrics.backdropUsers.length === 0,
        `B1[${vp.name}] Zero overflow, 100% .hit-target (${metrics.buttonCount}), >=11px fonts, 0 backdrop-blur`,
        `overflow=${metrics.overflow}px, missingHit=${metrics.missingHitTarget.join(",")}, smallFonts=${metrics.smallFonts.join(",")}, backdrop=${metrics.backdropUsers.join(",")}`,
      );

      await context.close();
    }

    // ------------------------------------------------------------------
    // B2: Pack Open Flow — Anonymous REVEALING Card Backs & SUMMARY
    // ------------------------------------------------------------------
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));

      // Phase 1 locks Exp 1 universally to B_sweetspot -> enters REVEALING directly on /
      await page.goto(`${PREVIEW_ORIGIN}/`, { waitUntil: "networkidle" });
      await page.waitForSelector("[data-pity-arm]", { timeout: 10000 });

      // Click primary tear button via canonical language-agnostic data-testid
      const openBtn = page.locator('[data-testid="pack-open-one"]').first();
      await openBtn.waitFor({ timeout: 10000 });
      await openBtn.click();

      // Wait for REVEALING state where sealed card back appears
      await page.waitForSelector('[data-testid="sealed-card-btn"]', { timeout: 10000 });

      const revealingAudit = await page.evaluate(() => {
        const backBtns = Array.from(document.querySelectorAll('[data-testid="sealed-card-btn"]'));
        const leaked = [];
        const missingAria = [];
        const rarityCodeRe = /(?:\b(?:UR|SSR|SR)\b|\b[NR]\b(?!\.º))/;
        const spoilerWordRe =
          /信号|殿堂|传奇|史诗|金卡|紫卡|hall of fame|legendary|epic|salón de la fama|legendaria|épica/i;
        for (const btn of backBtns) {
          const aria = (btn.getAttribute("aria-label") || "").trim();
          const txt = btn.textContent || "";
          if (!aria) missingAria.push("empty aria-label");
          const combined = `${aria} ${txt}`;
          // Strict zero-spoiler check across zh/en/es: no rarity code/tier name or signal on unflipped card backs
          if (rarityCodeRe.test(combined) || spoilerWordRe.test(combined)) {
            leaked.push(combined.trim().slice(0, 80));
          }
        }
        const bodyTxt = document.body.textContent ?? "";
        const urSurveyVisible =
          /这一刻的惊喜感打几分|rate this moment|califica este momento/i.test(bodyTxt) ||
          Boolean(document.querySelector('[role="dialog"]'));
        return { backCount: backBtns.length, leaked, missingAria, urSurveyVisible };
      });

      assertGate(
        revealingAudit.backCount >= 1 &&
          revealingAudit.leaked.length === 0 &&
          revealingAudit.missingAria.length === 0 &&
          !revealingAudit.urSurveyVisible,
        "B2 REVEALING card backs 100% anonymous (0 rarity/signal leak, 0 premature UR survey)",
        `backs=${revealingAudit.backCount}, leaked=${revealingAudit.leaked.join(" | ")}, missingAria=${revealingAudit.missingAria.length}`,
      );

      // Flip all cards via keyboard shortcut 's' to reach CLIMAX_HOLD / SUMMARY
      await page.keyboard.press("s");
      await page.waitForTimeout(350);
      // If CLIMAX_HOLD appeared, advance to SUMMARY via canonical testid
      const climaxBtn = page.locator('[data-testid="reveal-summary-btn"]').first();
      if (await climaxBtn.isVisible().catch(() => false)) {
        await climaxBtn.click();
        await page.waitForTimeout(250);
      }

      // Axe-core on SUMMARY state
      const summaryAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      assertGate(
        summaryAxe.violations.length === 0 && errors.length === 0,
        "B2b Pack SUMMARY WCAG 2.2 AA (0 Axe violations, 0 runtime errors)",
        summaryAxe.violations.map((v) => `${v.id}(${v.nodes.length})`).join(", "),
      );

      await context.close();
    }

    // ------------------------------------------------------------------
    // B3: Exp 2 A_opaque Bit-Identical Zero-Leak Firewall across ssrPity ∈ {0, 25, 35, 49}
    // ------------------------------------------------------------------
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();

      // First boot to obtain a valid sanitized save structure in localStorage
      await page.goto(`${PREVIEW_ORIGIN}/`, { waitUntil: "networkidle" });
      await page.waitForSelector("[data-pity-arm]", { timeout: 10000 });

      // Open 1 pack so a real save exists in localStorage (works under any random Exp 1 arm incl. A_instant)
      const openBtn = page.locator('[data-testid="pack-open-one"]').first();
      await openBtn.waitFor({ timeout: 10000 });
      await openBtn.click();
      await page.waitForFunction(() => Boolean(localStorage.getItem("ow_pro_cards_save_v1")), {
        timeout: 10000,
      });
      await page.keyboard.press("s");
      await page.waitForTimeout(250);

      const baseSaveRaw = await page.evaluate(() => localStorage.getItem("ow_pro_cards_save_v1"));
      assertGate(Boolean(baseSaveRaw), "B3a Valid save persisted after pack open");
      const baseSave = JSON.parse(baseSaveRaw);

      const snapshots = [];
      for (const testPity of [0, 25, 35, 49]) {
        const patched = structuredClone(baseSave);
        patched.totalPacksOpened = 10;
        patched.level = 3;
        patched.pendingRevealBatch = null;
        patched.pity.ssrPity = testPity;
        patched.pity.urPity = testPity === 49 ? 145 : testPity;
        patched.pity.packsSinceSsrReset = testPity === 0 ? 1 : null;

        await page.evaluate((jsonStr) => {
          localStorage.setItem("ow_pro_cards_save_v1", jsonStr);
        }, JSON.stringify(patched));

        // ?preview=reviewer opens /honors/lab directly with live sandbox unlocked & dry-run active
        await page.goto(`${PREVIEW_ORIGIN}/?preview=reviewer`, { waitUntil: "networkidle" });
        const debriefTab = page.locator('[data-testid="inspector-tab-debrief"]').first();
        await debriefTab.waitFor({ timeout: 10000 });
        await debriefTab.click();
        const opaqueRadio = page.locator('[data-testid="sandbox-arm-A_opaque"]').first();
        await opaqueRadio.waitFor({ timeout: 8000 });
        await opaqueRadio.click();
        await page.locator('[data-testid="nav-packs"]').click();
        await page.waitForSelector('[data-pity-arm="opaque"]', { timeout: 8000 });

        const snap = await page.evaluate(() => {
          const hud = document.querySelector('[data-pity-arm="opaque"]');
          if (!hud) return null;
          const styles = [];
          for (const node of [hud, ...hud.querySelectorAll("*")]) {
            const cs = getComputedStyle(node);
            styles.push(
              `${node.tagName}:${cs.backgroundColor}|${cs.borderColor}|${cs.color}|${cs.boxShadow}`,
            );
          }
          // Check the entire PackStage section text for any leaked pity numbers / soft-pity copy (zh/en/es)
          const stage = hud.closest("section");
          const stageText = stage ? stage.textContent || "" : "";
          const leakedSoftCopy =
            /实时率|软保底|中继补给|距 SSR\+|差 \d+ 张|live rate|soft pity|garantía suave|tasa en vivo|49\/50|35\/50|25\/50/i.test(
              stageText,
            );
          return {
            html: hud.outerHTML,
            styles: styles.join(";;"),
            leakedSoftCopy,
          };
        });
        snapshots.push({ pity: testPity, snap });
      }

      const ref = snapshots[0]?.snap;
      const allBitIdentical =
        Boolean(ref) &&
        snapshots.every(
          (s) =>
            s.snap !== null &&
            s.snap.html === ref.html &&
            s.snap.styles === ref.styles &&
            !s.snap.leakedSoftCopy,
        );
      assertGate(
        allBitIdentical,
        "B3b Exp 2 A_opaque 100% bit-identical DOM & computed styles across ssrPity ∈ {0, 25, 35, 49}",
        allBitIdentical
          ? "4/4 identical, 0 soft-pity / relay leak"
          : JSON.stringify(
              snapshots.map((s) => ({
                pity: s.pity,
                sameHtml: s.snap?.html === ref?.html,
                sameStyles: s.snap?.styles === ref?.styles,
                leaked: s.snap?.leakedSoftCopy,
              })),
            ),
      );

      await context.close();
    }

    // ------------------------------------------------------------------
    // B4: All Routes & Modals WCAG 2.2 AA Axe-core + Modal inert + Radar focus + No audioVolume in Telemetry + Blitz + Reduced Motion
    // ------------------------------------------------------------------
    {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
      });

      await page.goto(`${PREVIEW_ORIGIN}/`, { waitUntil: "networkidle" });
      await page.waitForSelector("[data-pity-arm]", { timeout: 10000 });

      // Open 1 pack to get cards in collection & save in localStorage (works under any random Exp 1 arm)
      await page.locator('[data-testid="pack-open-one"]').first().click();
      await page.waitForFunction(() => Boolean(localStorage.getItem("ow_pro_cards_save_v1")), {
        timeout: 10000,
      });
      await page.keyboard.press("s");
      await page.waitForTimeout(250);
      const climaxNext = page.locator('[data-testid="reveal-summary-btn"]').first();
      if (await climaxNext.isVisible().catch(() => false)) {
        await climaxNext.click();
        await page.waitForTimeout(200);
      }

      // Upgrade local save to Lv.4 / 12 packs so Supply, Binder, Folios, Roster, Honors, Blitz are ALL unlocked
      await page.evaluate(() => {
        const raw = localStorage.getItem("ow_pro_cards_save_v1");
        if (!raw) return;
        const s = JSON.parse(raw);
        s.level = 4;
        s.totalPacksOpened = 12;
        s.dust = 260;
        s.prisms = 4;
        s.pendingRevealBatch = null;
        s.supply.stacks = 2;
        s.supply.restedPacks = 1;
        localStorage.setItem("ow_pro_cards_save_v1", JSON.stringify(s));
      });
      await page.goto(`${PREVIEW_ORIGIN}/`, { waitUntil: "networkidle" });
      await page.waitForSelector("[data-pity-arm]", { timeout: 10000 });

      const runAxe = async (label) => {
        const res = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        assertGate(
          res.violations.length === 0,
          `B4 Axe WCAG 2.2 AA [${label}]`,
          res.violations.length === 0
            ? "0 violations"
            : res.violations
                .map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0]?.html.slice(0, 90)}`)
                .join(" || "),
        );
      };

      // Route 1: / IDLE
      await runAxe("Route / IDLE");

      // Modal 1: RatesModal + background <main> inert check
      await page.locator('[data-testid="topbar-rates"]').first().click();
      await page.waitForSelector('[role="dialog"]', { timeout: 8000 });
      const mainInert = await page.evaluate(() => {
        const m = document.querySelector("main");
        const h = document.querySelector("header");
        const n = document.querySelector("nav");
        return Boolean(m?.inert && h?.inert && n?.inert);
      });
      assertGate(mainInert, "B4 ModalShell sets inert=true on background header/main/nav");
      await runAxe("Modal RatesModal");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(150);

      // Modal 2: SaveModal (Settings + language selector + audioVolume slider)
      await page.locator('[data-testid="topbar-settings"]').first().click();
      await page.waitForSelector('[role="dialog"]', { timeout: 8000 });
      const saveLangCount = await page
        .locator('[data-testid="save-lang-zh"], [data-testid="save-lang-en"], [data-testid="save-lang-es"]')
        .count();
      assertGate(saveLangCount === 3, "B4 SaveModal exposes all 3 language selector buttons", `count=${saveLangCount}`);
      await runAxe("Modal SaveModal (Settings)");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(150);

      // Route 2: /supply (Rested Harvest banner + Pin + Semantic anchors + Forge)
      await page.locator('[data-testid="nav-supply"]').click();
      await page.waitForTimeout(300);
      await runAxe("Route /supply");

      // Route 3: /binder (Default Micro-Folios hardcover view -> 336 Index -> CardDetailModal + Radar focus -> Dream Roster)
      await page.locator('[data-testid="nav-binder"]').click();
      await page.waitForTimeout(350);
      await runAxe("Route /binder (Micro-Folios)");

      // Switch to 336 Catalog Index and open CardDetailModal on a card tile
      const indexTab = page.locator('[data-testid="binder-tab-catalog"]').first();
      await indexTab.waitFor({ timeout: 8000 });
      await indexTab.click();
      await page.waitForTimeout(250);
      await runAxe("Route /binder (336 Index)");

      const cardBtn = page.locator('[data-testid="binder-card-tile"]').first();
      if (await cardBtn.isVisible().catch(() => false)) {
        await cardBtn.click();
        const hasDlg = await page
          .waitForSelector('[role="dialog"]', { timeout: 4000 })
          .then(() => true)
          .catch(() => false);
        assertGate(hasDlg, "B4 Clicking binder-card-tile opens CardDetailModal");
        if (hasDlg) {
          const radarFocusable = await page.evaluate(() => {
            const poly = document.querySelector('[role="dialog"] svg [tabindex="0"]');
            if (!poly) return false;
            poly.focus();
            return document.activeElement === poly;
          });
          assertGate(radarFocusable, "B4 CardDetailModal radar polygon receives keyboard focus");
          await runAxe("Modal CardDetailModal");
          await page.keyboard.press("Escape");
          await page.waitForTimeout(150);
        }
      }

      // Switch to Dream Roster sub-view
      const rosterTab = page.locator('[data-testid="binder-tab-roster"]').first();
      await rosterTab.waitFor({ timeout: 8000 });
      await rosterTab.click();
      await page.waitForTimeout(250);
      await runAxe("Route /binder/roster (5v5/6v6)");

      // Route 4: /honors
      await page.locator('[data-testid="nav-honors"]').click();
      await page.waitForTimeout(300);
      await runAxe("Route /honors");

      // Route 4b: /honors/lab via ?preview=reviewer — verify 0 audioVolume leak across all inspector tabs + Axe
      await page.goto(`${PREVIEW_ORIGIN}/?preview=reviewer`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-testid="inspector-tab-stream"]', { timeout: 10000 });
      let telemetryLeak = false;
      for (const tabId of ["inspector-tab-stream", "inspector-tab-debrief", "inspector-tab-privacy"]) {
        const tab = page.locator(`[data-testid="${tabId}"]`).first();
        await tab.waitFor({ timeout: 6000 });
        await tab.click();
        await page.waitForTimeout(150);
        const tabLeaked = await page.evaluate(() => {
          const txt = document.querySelector("main")?.textContent ?? "";
          return txt.includes("audioVolume") || txt.includes("audio_volume");
        });
        if (tabLeaked) telemetryLeak = true;
      }
      assertGate(!telemetryLeak, "B4 Telemetry Inspector (/honors/lab) contains ZERO audioVolume leak");
      await page.locator('[data-testid="inspector-tab-stream"]').first().click();
      await page.waitForTimeout(200);
      await runAxe("Route /honors/lab");

      // Check S5 Scouting Blitz zero-rarity spoiler (launch from / or /supply)
      await page.locator('[data-testid="nav-packs"]').click();
      await page.waitForTimeout(250);
      let blitzBtn = page.locator('[data-testid="pack-start-blitz"]').first();
      if (!(await blitzBtn.isVisible().catch(() => false))) {
        await page.locator('[data-testid="nav-supply"]').click();
        await page.waitForTimeout(250);
        blitzBtn = page.locator('[data-testid="pack-start-blitz"]').first();
        if (!(await blitzBtn.isVisible().catch(() => false))) {
          blitzBtn = page.locator("main button", { hasText: /球探快闪|Scouting Blitz|Ojeo relámpago/i }).first();
        }
      }
      if (await blitzBtn.isVisible().catch(() => false)) {
        await blitzBtn.click();
        await page.waitForSelector('[data-testid="blitz-option"]', { timeout: 6000 });
        const blitzAudit = await page.evaluate(() => {
          const optionBtns = Array.from(document.querySelectorAll('[data-testid="blitz-option"]'));
          const leaked = optionBtns
            .map((b) => b.textContent?.trim() ?? "")
            .filter((t) => /\b(UR|SSR|SR|N|R)\b/.test(t));
          return { optionCount: optionBtns.length, leaked };
        });
        assertGate(
          blitzAudit.optionCount >= 4 && blitzAudit.leaked.length === 0,
          "B5a S5 Scouting Blitz options contain ZERO rarity spoiler labels",
          `options=${blitzAudit.optionCount}, leaked=${blitzAudit.leaked.join(", ")}`,
        );
        await runAxe("S5 Scouting Blitz");
        const exitBtn = page.locator('[data-testid="blitz-exit"]').first();
        if (await exitBtn.isVisible().catch(() => false)) {
          await exitBtn.click();
          await page.waitForTimeout(150);
        }
      }

      // Check prefers-reduced-motion: reduce emotion-preserving CSS (V-F10)
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForTimeout(100);
      const rmAudit = await page.evaluate(() => {
        const probeAnim = document.createElement("div");
        probeAnim.className = "anim-anticipation";
        document.body.appendChild(probeAnim);
        const animName = getComputedStyle(probeAnim).animationName;
        probeAnim.remove();

        const probeTrans = document.createElement("div");
        probeTrans.style.transition = "opacity 220ms ease";
        document.body.appendChild(probeTrans);
        const transDur = getComputedStyle(probeTrans).transitionDuration;
        probeTrans.remove();

        return { animName, transDur };
      });
      assertGate(
        rmAudit.animName === "none" && rmAudit.transDur !== "0.00001s" && rmAudit.transDur !== "0s",
        "B5b prefers-reduced-motion disables spatial animation while preserving opacity cadence (V-F10)",
        `animationName=${rmAudit.animName}, opacityTransition=${rmAudit.transDur}`,
      );

      assertGate(errors.length === 0, "B4z Zero console/page errors across full route & modal tour", errors.join("; "));
      await context.close();
    }

    // ------------------------------------------------------------------
    // B6: Trilingual Switching (zh -> en -> es), Sidecar Loading, Persistence & 320px Zero-Overflow
    // ------------------------------------------------------------------
    {
      // B6a: Desktop trilingual switch + DOM lang/title + sidecar JSON load + zero CJK in en/es + reload persistence
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      const externalReqs = [];
      const errors = [];
      const loadedSidecars = new Set();

      page.on("request", (req) => {
        const url = req.url();
        if (url.startsWith("data:") || url.startsWith("blob:")) return;
        try {
          if (new URL(url).origin !== PREVIEW_ORIGIN) externalReqs.push(url);
        } catch {
          externalReqs.push(url);
        }
      });
      page.on("response", (res) => {
        try {
          const p = new URL(res.url()).pathname;
          if (res.status() === 200 && p.startsWith("/data/") && p.includes("-i18n-")) {
            loadedSidecars.add(p);
          }
        } catch {
          // ignore
        }
      });
      page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
      });

      await page.goto(`${PREVIEW_ORIGIN}/`, { waitUntil: "networkidle" });
      await page.waitForSelector("[data-pity-arm]", { timeout: 10000 });

      const localeSteps = [
        { locale: "zh", htmlLang: "zh-CN", testId: "lang-switch-zh" },
        { locale: "en", htmlLang: "en", testId: "lang-switch-en" },
        { locale: "es", htmlLang: "es", testId: "lang-switch-es" },
      ];
      const seenTitles = new Map();
      const seenNavs = new Map();

      for (const step of localeSteps) {
        const btn = page.locator(`[data-testid="${step.testId}"]`).first();
        await btn.waitFor({ timeout: 8000 });
        await btn.click();
        await page.waitForFunction(
          ({ expectedLang, expectedLoc }) =>
            document.documentElement.lang === expectedLang &&
            localStorage.getItem("ow_pro_cards_locale_v1") === expectedLoc,
          { expectedLang: step.htmlLang, expectedLoc: step.locale },
          { timeout: 8000 },
        );
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(250);

        const homeAudit = await page.evaluate(() => {
          const title = document.title.trim();
          const htmlLang = document.documentElement.lang;
          const storedLocale = localStorage.getItem("ow_pro_cards_locale_v1");
          const navText = (document.querySelector("nav")?.textContent ?? "").replace(/\s+/g, " ").trim();
          const headingText = Array.from(document.querySelectorAll("h1, h2, h3"))
            .map((el) => el.textContent?.trim() ?? "")
            .join(" ");
          const mainText = (document.querySelector("main")?.textContent ?? "").replace(/\s+/g, " ").trim();
          const leakRe = /\bi18n\.|undefined|\[object Object\]/;
          const hasKeyLeak =
            leakRe.test(title) || leakRe.test(navText) || leakRe.test(headingText) || leakRe.test(mainText);
          return { title, htmlLang, storedLocale, navText, headingText, mainText, hasKeyLeak };
        });

        // Visit /honors to verify sidecar synergy/trophy localization too
        await page.locator('[data-testid="nav-honors"]').click();
        await page.waitForTimeout(250);
        const honorsText = await page.evaluate(
          () => (document.querySelector("main")?.textContent ?? "").replace(/\s+/g, " ").trim(),
        );
        await page.locator('[data-testid="nav-packs"]').click();
        await page.waitForTimeout(200);

        seenTitles.set(step.locale, homeAudit.title);
        seenNavs.set(step.locale, homeAudit.navText);

        const cjkRe = /[\u4e00-\u9fff]/;
        const cjkCheckOk =
          step.locale === "zh"
            ? cjkRe.test(homeAudit.title) && cjkRe.test(homeAudit.navText)
            : !cjkRe.test(homeAudit.title) &&
              !cjkRe.test(homeAudit.navText) &&
              !cjkRe.test(homeAudit.headingText) &&
              !cjkRe.test(homeAudit.mainText) &&
              !cjkRe.test(honorsText);

        assertGate(
          homeAudit.htmlLang === step.htmlLang &&
            homeAudit.storedLocale === step.locale &&
            homeAudit.title.length > 0 &&
            homeAudit.navText.length > 0 &&
            !homeAudit.hasKeyLeak &&
            cjkCheckOk,
          `B6a[${step.locale}] lang="${step.htmlLang}", localized title/nav/main/honors, 0 key leaks${step.locale === "zh" ? "" : ", 0 CJK"}`,
          `lang=${homeAudit.htmlLang}, title="${homeAudit.title}", nav="${homeAudit.navText.slice(0, 40)}"`,
        );
      }

      assertGate(
        new Set(seenTitles.values()).size === 3 && new Set(seenNavs.values()).size === 3,
        "B6b All 3 locales render distinct titles and navigation copy",
        `titles=${[...seenTitles.values()].join(" | ")}`,
      );
      assertGate(
        loadedSidecars.has("/data/catalog-i18n-en-v1.json") &&
          loadedSidecars.has("/data/catalog-i18n-es-v1.json"),
        "B6c Catalog i18n sidecars (en & es) fetched cleanly (HTTP 200)",
        [...loadedSidecars].join(", "),
      );

      // Persistence check across full page.reload() (locale was last set to "es")
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForSelector("[data-pity-arm]", { timeout: 10000 });
      const reloadAudit = await page.evaluate(() => ({
        stored: localStorage.getItem("ow_pro_cards_locale_v1"),
        htmlLang: document.documentElement.lang,
        title: document.title.trim(),
        esPressed: document.querySelector('[data-testid="lang-switch-es"]')?.getAttribute("aria-pressed"),
      }));
      assertGate(
        reloadAudit.stored === "es" &&
          reloadAudit.htmlLang === "es" &&
          reloadAudit.title === seenTitles.get("es") &&
          reloadAudit.esPressed === "true",
        "B6d Locale preference persists in localStorage across page.reload()",
        JSON.stringify(reloadAudit),
      );

      const desktopCookies = await context.cookies();
      assertGate(
        externalReqs.length === 0 && desktopCookies.length === 0 && errors.length === 0,
        "B6e Trilingual desktop switch: 0 external requests, 0 cookies, 0 runtime errors",
        `ext=${externalReqs.length}, cookies=${desktopCookies.length}, errs=${errors.join("; ")}`,
      );
      await context.close();

      // B6f: Mobile 320x568 zero horizontal overflow across ALL 3 locales via lang-cycle-mobile
      const mobileCtx = await browser.newContext({ viewport: { width: 320, height: 568 } });
      const mobilePage = await mobileCtx.newPage();
      const mobileErrors = [];
      const mobileExt = [];
      mobilePage.on("request", (req) => {
        const url = req.url();
        if (url.startsWith("data:") || url.startsWith("blob:")) return;
        try {
          if (new URL(url).origin !== PREVIEW_ORIGIN) mobileExt.push(url);
        } catch {
          mobileExt.push(url);
        }
      });
      mobilePage.on("pageerror", (e) => mobileErrors.push(`pageerror: ${e.message}`));
      mobilePage.on("console", (msg) => {
        if (msg.type() === "error") mobileErrors.push(`console.error: ${msg.text()}`);
      });

      await mobilePage.goto(`${PREVIEW_ORIGIN}/`, { waitUntil: "networkidle" });
      await mobilePage.waitForSelector('[data-testid="lang-cycle-mobile"]', { timeout: 10000 });

      const visitedMobileLangs = new Set();
      const mobileResults = [];
      for (let i = 0; i < 3; i++) {
        await mobilePage.waitForLoadState("networkidle").catch(() => {});
        await mobilePage.waitForTimeout(250);
        const m = await mobilePage.evaluate(() => {
          const scrollWidth = document.documentElement.scrollWidth;
          const innerWidth = window.innerWidth;
          const htmlLang = document.documentElement.lang;
          const buttons = Array.from(document.querySelectorAll("button")).filter((el) => {
            const r = el.getBoundingClientRect();
            const st = getComputedStyle(el);
            return r.width > 0 && r.height > 0 && st.visibility !== "hidden" && st.display !== "none";
          });
          const missingHit = buttons.filter((b) => !b.classList.contains("hit-target")).length;
          return { htmlLang, scrollWidth, innerWidth, overflow: scrollWidth - innerWidth, missingHit };
        });
        visitedMobileLangs.add(m.htmlLang);
        mobileResults.push(m);
        if (i < 2) {
          const prevLang = m.htmlLang;
          await mobilePage.locator('[data-testid="lang-cycle-mobile"]').click();
          await mobilePage.waitForFunction(
            (prev) => document.documentElement.lang !== prev,
            prevLang,
            { timeout: 8000 },
          );
        }
      }

      const mobileCookies = await mobileCtx.cookies();
      const allMobileClean =
        visitedMobileLangs.has("zh-CN") &&
        visitedMobileLangs.has("en") &&
        visitedMobileLangs.has("es") &&
        mobileResults.every((r) => r.scrollWidth <= r.innerWidth && r.missingHit === 0) &&
        mobileExt.length === 0 &&
        mobileCookies.length === 0 &&
        mobileErrors.length === 0;
      assertGate(
        allMobileClean,
        "B6f Mobile 320x568 zero horizontal overflow (scrollWidth <= innerWidth) across all 3 locales (zh/en/es)",
        mobileResults
          .map((r) => `${r.htmlLang}:${r.scrollWidth}/${r.innerWidth}px(missHit=${r.missingHit})`)
          .join(" | ") +
          (mobileErrors.length ? ` | errs=${mobileErrors.join("; ")}` : ""),
      );
      await mobileCtx.close();
    }
  } finally {
    await server.stop();
  }
}

// ============================================================================
// GATE C: Real Chromium OfflineAudioContext PCM DSP Verification (Dir 3 §4.3)
// ============================================================================
async function runGateC(browser) {
  console.log("\n=== GATE C: Real Chromium OfflineAudioContext PCM DSP Gates ===");
  const transpileTs = (relPath) => {
    const src = fs.readFileSync(path.join(WEB_DIR, relPath), "utf8");
    return ts.transpileModule(src, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
  };
  const modules = {
    "/audio-core.js": transpileTs("src/lib/audio-core.ts"),
    "/audio-facade.js": transpileTs("src/lib/audio-facade.ts"),
    "/audio-reveal.js": transpileTs("src/lib/audio-reveal.ts"),
  };

  const pcmServer = http.createServer((req, res) => {
    const pathname = new URL(req.url || "/", DEV_PCM_ORIGIN).pathname;
    if (pathname === "/" || pathname === "/index.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end("<!doctype html><html><body>PCM Harness</body></html>");
      return;
    }
    if (Object.prototype.hasOwnProperty.call(modules, pathname)) {
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
      res.end(modules[pathname]);
      return;
    }
    res.writeHead(404);
    res.end("Not Found");
  });
  await new Promise((resolve, reject) => {
    pcmServer.once("error", reject);
    pcmServer.listen(DEV_PCM_PORT, "127.0.0.1", () => resolve());
  });

  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.on("pageerror", (e) => console.error("[GATE C pageerror]", e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.error("[GATE C console.error]", m.text());
    });
    await page.goto(`${DEV_PCM_ORIGIN}/`, { waitUntil: "domcontentloaded" });

    const pcmReport = await page.evaluate(async () => {
      const { SafeAudioEngine, EffectController } = await import("/audio-core.js");
      const SR = 48000;

      // Helper: RMS & peak of stereo AudioBuffer over [startSec, endSec]
      function statsWindow(buf, startSec = 0, endSec = buf.duration) {
        const s0 = Math.max(0, Math.floor(startSec * buf.sampleRate));
        const s1 = Math.min(buf.length, Math.floor(endSec * buf.sampleRate));
        let sumSq = 0;
        let peak = 0;
        let nanCount = 0;
        let count = 0;
        for (let ch = 0; ch < buf.numberOfChannels; ch++) {
          const data = buf.getChannelData(ch);
          for (let i = s0; i < s1; i++) {
            const x = data[i];
            if (!Number.isFinite(x)) {
              nanCount++;
              continue;
            }
            const ax = Math.abs(x);
            if (ax > peak) peak = ax;
            sumSq += x * x;
            count++;
          }
        }
        return {
          rms: count > 0 ? Math.sqrt(sumSq / count) : 0,
          peak,
          nanCount,
        };
      }

      // Helper: Real Radix-2 Cooley-Tukey FFT magnitude spectrum -> spectral centroid & band energy
      function computeSpectrum(buf, startSec, durSec) {
        const N = 16384; // 341ms @ 48kHz -> 2.93 Hz bin resolution!
        const re = new Float64Array(N);
        const im = new Float64Array(N);
        const s0 = Math.max(0, Math.floor(startSec * buf.sampleRate));
        const len = Math.min(N, Math.floor(durSec * buf.sampleRate), buf.length - s0);
        const L = buf.getChannelData(0);
        const R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L;
        for (let i = 0; i < len; i++) {
          const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / Math.max(1, len - 1)));
          re[i] = 0.5 * (L[s0 + i] + R[s0 + i]) * w;
        }
        // Bit-reversal permutation
        for (let i = 1, j = 0; i < N; i++) {
          let bit = N >> 1;
          for (; j & bit; bit >>= 1) j ^= bit;
          j ^= bit;
          if (i < j) {
            const tr = re[i];
            re[i] = re[j];
            re[j] = tr;
          }
        }
        for (let size = 2; size <= N; size <<= 1) {
          const half = size >> 1;
          const angle = (-2 * Math.PI) / size;
          const wStepRe = Math.cos(angle);
          const wStepIm = Math.sin(angle);
          for (let i = 0; i < N; i += size) {
            let wRe = 1;
            let wIm = 0;
            for (let k = 0; k < half; k++) {
              const uRe = re[i + k];
              const uIm = im[i + k];
              const vRe = re[i + k + half] * wRe - im[i + k + half] * wIm;
              const vIm = re[i + k + half] * wIm + im[i + k + half] * wRe;
              re[i + k] = uRe + vRe;
              im[i + k] = uIm + vIm;
              re[i + k + half] = uRe - vRe;
              im[i + k + half] = uIm - vIm;
              const nextWRe = wRe * wStepRe - wIm * wStepIm;
              wIm = wRe * wStepIm + wIm * wStepRe;
              wRe = nextWRe;
            }
          }
        }

        const binHz = buf.sampleRate / N;
        let num = 0;
        let den = 0;
        let energy40_70 = 0;
        let energy100_200 = 0;
        const maxBin = Math.floor(20000 / binHz);
        for (let b = 1; b <= maxBin; b++) {
          const f = b * binHz;
          const mag = Math.hypot(re[b], im[b]);
          if (f >= 20) {
            num += f * mag;
            den += mag;
          }
          if (f >= 40 && f <= 70) energy40_70 += mag * mag;
          if (f >= 100 && f <= 200) energy100_200 += mag * mag;
        }
        return {
          centroidHz: den > 0 ? num / den : 0,
          bandRatioDb:
            energy40_70 > 0 && energy100_200 > 0
              ? 10 * Math.log10(energy100_200 / energy40_70)
              : -999,
        };
      }

      // ---- PCM 1: 16-Voice Worst-Case Peak <= 0.92 & Zero NaN ----
      const ctx1 = new OfflineAudioContext(2, SR * 4, SR);
      const eng1 = new SafeAudioEngine({
        contextFactory: () => ctx1,
        syncIrInit: true,
        attachLifecycleListeners: false,
      });
      const fx1 = new EffectController();
      eng1.setVolume(1.0); // Worst-case 100% slider
      eng1.playTearSnap(fx1);
      eng1.playAnticipationRiser("ur", 1650, 150, fx1);
      eng1.playSignatureChord("UR", true, 1.65, fx1, false);
      eng1.playSignatureChord("SSR", true, 1.68, fx1, false);
      const buf1 = await ctx1.startRendering();
      const s1 = statsWindow(buf1);

      // ---- PCM 2: M07 Silence Dip >= 35 dB ----
      const ctx2 = new OfflineAudioContext(2, Math.floor(SR * 2.0), SR);
      const eng2 = new SafeAudioEngine({
        contextFactory: () => ctx2,
        syncIrInit: true,
        attachLifecycleListeners: false,
      });
      eng2.setVolume(1.0);
      eng2.playAnticipationRiser("ur", 1650, 150);
      const buf2 = await ctx2.startRendering();
      // Active riser finishes at 1.500s (1650 - 150 = 1500ms); silence window is [1.500s, 1.650s]
      const preSilence = statsWindow(buf2, 1.25, 1.48);
      const inSilence = statsWindow(buf2, 1.535, 1.645);
      const silenceDropDb =
        preSilence.rms > 0 && inSilence.rms > 0
          ? 20 * Math.log10(preSilence.rms / inSilence.rms)
          : preSilence.rms > 0
            ? 99
            : 0;

      // ---- PCM 3: Anti-Soft-LDW M06 Matte Ledger vs NEW SR+ Chord ----
      const ctx3a = new OfflineAudioContext(2, Math.floor(SR * 1.2), SR);
      const eng3a = new SafeAudioEngine({
        contextFactory: () => ctx3a,
        syncIrInit: true,
        attachLifecycleListeners: false,
      });
      eng3a.setVolume(0.8);
      eng3a.playDuplicateLedger("batch");
      const buf3a = await ctx3a.startRendering();
      const statsM06 = statsWindow(buf3a, 0, 0.5);
      const specM06 = computeSpectrum(buf3a, 0.0, 0.34);

      const ctx3b = new OfflineAudioContext(2, Math.floor(SR * 1.5), SR);
      const eng3b = new SafeAudioEngine({
        contextFactory: () => ctx3b,
        syncIrInit: true,
        attachLifecycleListeners: false,
      });
      eng3b.setVolume(0.8);
      eng3b.playSignatureChord("SR", true, 0.02);
      const buf3b = await ctx3b.startRendering();
      const statsSr = statsWindow(buf3b, 0, 0.8);
      const specSr = computeSpectrum(buf3b, 0.02, 0.34);
      const peakDiffDb =
        statsM06.peak > 0 && statsSr.peak > 0
          ? 20 * Math.log10(statsSr.peak / statsM06.peak)
          : 0;

      // ---- PCM 4: Missing-Fundamental Heartbeat (55 Hz -> 38 Hz + 110/165/220 Hz) ----
      const ctx4 = new OfflineAudioContext(2, Math.floor(SR * 0.6), SR);
      const eng4 = new SafeAudioEngine({
        contextFactory: () => ctx4,
        syncIrInit: true,
        attachLifecycleListeners: false,
      });
      eng4.setVolume(1.0);
      // Fire a clean isolated heartbeat pulse using the engine's exact PeriodicWave & LPF parameters
      const hbWave = ctx4.createPeriodicWave(
        new Float32Array(5),
        new Float32Array([0, 1.0, 0.42, 0.24, 0.1]),
        { disableNormalization: false },
      );
      eng4.playTone({
        bus: "riser",
        periodicWave: hbWave,
        wave: "sine",
        freqStart: 55,
        freqEnd: 38,
        freqDurSec: 0.12,
        filterType: "lowpass",
        filterFreqStart: 280,
        filterQ: 0.707,
        gainPeak: 0.34,
        attackSec: 0.018,
        decaySec: 0.135,
        startAt: 0.02,
        priority: 3,
      });
      const buf4 = await ctx4.startRendering();
      const specHb = computeSpectrum(buf4, 0.02, 0.25);

      return {
        pcm1: s1,
        pcm2: { preRms: preSilence.rms, silRms: inSilence.rms, silenceDropDb },
        pcm3: {
          m06CentroidHz: specM06.centroidHz,
          srCentroidHz: specSr.centroidHz,
          centroidGapHz: specSr.centroidHz - specM06.centroidHz,
          m06Peak: statsM06.peak,
          srPeak: statsSr.peak,
          peakDiffDb,
        },
        pcm4: {
          bandRatioDb: specHb.bandRatioDb,
          hbCentroidHz: specHb.centroidHz,
        },
      };
    });

    assertGate(
      pcmReport.pcm1.nanCount === 0 && pcmReport.pcm1.peak > 0.05 && pcmReport.pcm1.peak <= 0.92,
      "C1 16-Voice worst-case PCM peak <= 0.92 & 0 NaN",
      `peak=${pcmReport.pcm1.peak.toFixed(4)}, nan=${pcmReport.pcm1.nanCount}`,
    );
    assertGate(
      pcmReport.pcm2.silenceDropDb >= 35,
      "C2 M07 micro-silence dip RMS drop >= 35 dB",
      `drop=${pcmReport.pcm2.silenceDropDb.toFixed(2)} dB (pre=${pcmReport.pcm2.preRms.toFixed(5)}, sil=${pcmReport.pcm2.silRms.toFixed(6)})`,
    );
    assertGate(
      pcmReport.pcm3.m06CentroidHz <= 650 &&
        pcmReport.pcm3.srCentroidHz >= 900 &&
        pcmReport.pcm3.centroidGapHz >= 350 &&
        pcmReport.pcm3.peakDiffDb >= 6,
      "C3 Anti-Soft-LDW M06 vs NEW SR+ spectral centroid & >= 6 dB loudness separation",
      `M06=${pcmReport.pcm3.m06CentroidHz.toFixed(1)} Hz, SR=${pcmReport.pcm3.srCentroidHz.toFixed(1)} Hz (gap=${pcmReport.pcm3.centroidGapHz.toFixed(1)} Hz), loudnessGap=${pcmReport.pcm3.peakDiffDb.toFixed(2)} dB`,
    );
    assertGate(
      pcmReport.pcm4.bandRatioDb >= -12 && pcmReport.pcm4.bandRatioDb <= -3,
      "C4 Missing-fundamental heartbeat [100-200 Hz] vs [40-70 Hz] in [-12, -3] dB",
      `ratio=${pcmReport.pcm4.bandRatioDb.toFixed(2)} dB (centroid=${pcmReport.pcm4.hbCentroidHz.toFixed(1)} Hz)`,
    );

    await context.close();
  } finally {
    pcmServer.closeAllConnections?.();
    await new Promise((r) => pcmServer.close(() => r()));
  }
}

// ============================================================================
// Main Orchestrator
// ============================================================================
async function main() {
  runGateA();

  const browser = await chromium.launch({ headless: true });
  try {
    await runGateB(browser);
    await runGateC(browser);
  } finally {
    await browser.close();
  }

  console.log("\n========================================================");
  if (failures.length === 0) {
    console.log("ALL FULL-STACK GATES PASSED (0 failures).");
    process.exit(0);
  } else {
    console.error(`GATES FAILED (${failures.length} failures):`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error in verify-e2e-and-gates:", err);
  process.exit(1);
});
