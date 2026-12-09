import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { estimateSyne800AdvanceEm, getHandleFontStyle } from "../src/lib/handle-fit.js";
import { StorageAdapter } from "../src/lib/storage.js";
import { TelemetryClient } from "../src/lib/telemetry.js";

const WEB_ROOT = resolve(import.meta.dirname, "..");

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...walkFiles(full));
    } else if (/\.(svelte|ts|css|html)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe("Web frontend hygiene, CSP, visual/audio red lines & privacy invariants", () => {
  it("has zero external font/CDN URLs, zero {@html}, and zero innerHTML across apps/web/src and index.html", () => {
    const files = [
      join(WEB_ROOT, "index.html"),
      ...walkFiles(join(WEB_ROOT, "src")),
    ];

    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, `${file} must not reference external fonts/CDNs`).not.toMatch(
        /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare/i,
      );
      expect(text, `${file} must not use Svelte {@html}`).not.toMatch(/\{@html\b/);
      expect(text, `${file} must not use innerHTML`).not.toMatch(/\.innerHTML\b/);
    }
  });

  it("enforces Dir2 V-F10/V-F12 & Dir3 CSP red lines statically across apps/web/src", () => {
    const files = walkFiles(join(WEB_ROOT, "src"));
    for (const file of files) {
      const raw = readFileSync(file, "utf8");
      // Strip HTML/JS/CSS comments so explanatory comments never false-positive
      const text = raw
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|\s)\/\/[^\n]*/g, "$1");
      expect(text, `${file} must not use backdrop-blur`).not.toMatch(/backdrop-blur/);
      expect(text, `${file} must not animate width via transition-[width]`).not.toMatch(
        /transition-\[width\]/,
      );
      expect(text, `${file} must not animate progress bar style:width`).not.toMatch(
        /style:width=/,
      );
      expect(text, `${file} must not use sub-11px text-[10px]`).not.toMatch(/text-\[10px\]/);
      expect(text, `${file} must not use feTurbulence`).not.toMatch(/feTurbulence/i);
      expect(text, `${file} must not use AudioWorklet/ScriptProcessor/<audio>`).not.toMatch(
        /audioWorklet|createScriptProcessor|<audio\b|\.(mp3|wav|ogg)\b/i,
      );
      expect(text, `${file} must not use outdated Zeigarnik copy`).not.toMatch(/蔡格尼克/);
      expect(text, `${file} must not use mix-blend-mode in card surfaces`).not.toMatch(
        /mix-blend-/,
      );
    }

    const headers = readFileSync(join(WEB_ROOT, "public/_headers"), "utf8");
    expect(headers).toContain("script-src 'self'");
    expect(headers).toContain("worker-src 'none'");
    expect(headers).toContain("font-src 'self'");
  });

  it("enforces 100% .hit-target coverage across every <button> in Svelte sources (V-F10)", () => {
    const svelteFiles = walkFiles(join(WEB_ROOT, "src")).filter((f) =>
      f.endsWith(".svelte"),
    );
    const missing: string[] = [];
    for (const file of svelteFiles) {
      const text = readFileSync(file, "utf8");
      let idx = 0;
      while ((idx = text.indexOf("<button", idx)) !== -1) {
        // Walk forward tracking Svelte {...} brace depth and quotes to find true closing '>'
        let depth = 0;
        let quote: string | null = null;
        let end = idx + 7;
        for (; end < text.length; end++) {
          const ch = text[end]!;
          if (quote) {
            if (ch === "\\" && end + 1 < text.length) {
              end += 1;
              continue;
            }
            if (ch === quote) quote = null;
            continue;
          }
          if (ch === '"' || ch === "'" || ch === "`") {
            quote = ch;
            continue;
          }
          if (ch === "{") depth += 1;
          else if (ch === "}") depth = Math.max(0, depth - 1);
          else if (ch === ">" && depth === 0) break;
        }
        const tag = text.slice(idx, end + 1);
        if (!tag.includes("hit-target")) {
          missing.push(`${file}: ${tag.slice(0, 140).replace(/\s+/g, " ")}`);
        }
        idx = end + 1;
      }
    }
    expect(missing, `Buttons missing .hit-target:\n${missing.join("\n")}`).toEqual([]);
  });

  it("has zero links or redirects back to the apex main site (tnyh0330.com)", () => {
    const files = [
      join(WEB_ROOT, "index.html"),
      join(WEB_ROOT, "public/robots.txt"),
      join(WEB_ROOT, "public/og-card.svg"),
      ...walkFiles(join(WEB_ROOT, "src")),
    ];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, `${file} must not link to apex tnyh0330.com`).not.toMatch(
        /https?:\/\/tnyh0330\.com(?![a-z0-9-])/i,
      );
      expect(text, `${file} must not contain anchor pointing to tnyh0330.com`).not.toMatch(
        /<a\b[^>]*tnyh0330\.com[^>]*>/i,
      );
    }
  });

  it("enforces strict telemetryDryRun (zero automatic fetch calls in reviewer preview mode)", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    try {
      const client = new TelemetryClient({
        initialDryRun: true,
        initialLabOverride: true,
        initialEnabled: true,
        getContext: () => ({
          vp: "desktop",
          input: "mouse",
          lang: "zh",
          audio: true,
          fast: false,
          reduced_motion: false,
          returning_local: false,
        }),
      });

      for (let i = 0; i < 10; i++) {
        client.emit({
          t_rel_ms: i * 100,
          type: "modal_inspect",
          modal: "rates",
          session_packs_so_far: i,
        });
      }
      await client.flush("manual");
      await client.submitSurvey({
        promptId: "exit_survey",
        score: 5,
        packsAtSubmit: 10,
      });

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(client.getBatchLog().length).toBeGreaterThanOrEqual(1);
      expect(client.getBatchLog()[0]?.status).toBe("dry_run");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("validates i18n runtime & trilingual locale dictionaries (zero external URLs, zero forbidden patterns, zero CJK in en/es)", () => {
    const i18nDir = join(WEB_ROOT, "src/lib/i18n");
    expect(existsSync(i18nDir), `Missing i18n directory: ${i18nDir}`).toBe(true);

    const i18nFiles = walkFiles(i18nDir);
    expect(i18nFiles.length, "Expected i18n runtime and locale source files").toBeGreaterThanOrEqual(5);

    for (const file of i18nFiles) {
      const raw = readFileSync(file, "utf8");
      const text = raw
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|\s)\/\/[^\n]*/g, "$1");
      expect(text, `${file} must not reference external fonts/CDNs`).not.toMatch(
        /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare/i,
      );
      expect(text, `${file} must not contain forbidden Zeigarnik copy`).not.toMatch(/蔡格尼克/);
      expect(text, `${file} must not use forbidden UI/CSP patterns`).not.toMatch(
        /backdrop-blur|transition-\[width\]|style:width=|text-\[10px\]|feTurbulence|mix-blend-|\{@html\b|\.innerHTML\b/i,
      );
    }

    const localeDir = join(i18nDir, "locales");
    for (const loc of ["zh", "en", "es"] as const) {
      const locPath = join(localeDir, `${loc}.ts`);
      expect(existsSync(locPath), `Missing locale dictionary: ${locPath}`).toBe(true);
      const raw = readFileSync(locPath, "utf8");
      const stripped = raw
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/(^|\s)\/\/[^\n]*/g, "$1");
      expect(stripped.trim().length, `${loc}.ts must be non-empty`).toBeGreaterThan(100);
      if (loc === "zh") {
        expect(stripped, "zh.ts must contain Simplified Chinese characters").toMatch(/[\u4e00-\u9fff]/);
      } else {
        expect(stripped, `${loc}.ts must contain zero CJK characters`).not.toMatch(/[\u4e00-\u9fff]/);
      }
    }
  });

  it("gracefully degrades StorageAdapter to memory-only when localStorage throws", () => {
    const warnings: boolean[] = [];
    const throwingStorage = {
      getItem() {
        throw new Error("QuotaExceededError");
      },
      setItem() {
        throw new Error("QuotaExceededError");
      },
      removeItem() {
        throw new Error("SecurityError");
      },
    };
    vi.stubGlobal("localStorage", throwingStorage);
    try {
      const adapter = new StorageAdapter((status) => {
        warnings.push(status.memoryOnly);
      });
      expect(adapter.readRaw()).toBeNull();
      expect(adapter.getStatus().memoryOnly).toBe(true);
      expect(warnings.some(Boolean)).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("fits every catalog handle inside showcase & binder corner-lug frames without clipping (>=11px floor)", () => {
    const css = readFileSync(join(WEB_ROOT, "src/app.css"), "utf8");
    expect(css).toMatch(/\.v5-dc-bracket\s*\{[^}]*container-type:\s*inline-size/s);
    expect(css).toMatch(/\.v5-handle-fit-box\s*\{[^}]*container-type:\s*inline-size/s);

    const catalog = JSON.parse(
      readFileSync(join(WEB_ROOT, "public/data/catalog-v1.json"), "utf8"),
    ) as { cols: string[]; rows: unknown[][] };
    const handleIdx = catalog.cols.indexOf("handle");
    expect(handleIdx).toBeGreaterThanOrEqual(0);
    const handles = Array.from(
      new Set(catalog.rows.map((row) => String(row[handleIdx]).trim())),
    );
    expect(handles).toContain("KMoMo");
    expect(handles).toContain("wakawaka");
    expect(handles).toContain("Kenmohororo");

    function evalStyleWidthPx(style: string, availPx: number, handle: string): {
      fontSizePx: number;
      renderedPx: number;
      hasCqi: boolean;
    } {
      const fsMatch = style.match(/font-size:([^;]+);/);
      const lsMatch = style.match(/letter-spacing:([-\d.]+)em;/);
      const padMatch = style.match(/padding-left:([-\d.]+)em;/);
      expect(fsMatch, `missing font-size in ${style}`).not.toBeNull();
      expect(lsMatch, `missing letter-spacing in ${style}`).not.toBeNull();

      const fsRaw = fsMatch![1]!.trim();
      const clampMatch = fsRaw.match(/^clamp\(([\d.]+)px,([\d.]+)cqi,([\d.]+)px\)$/);
      let fontSizePx: number;
      let hasCqi = false;
      if (clampMatch) {
        hasCqi = true;
        const minPx = Number(clampMatch[1]);
        const cqi = Number(clampMatch[2]);
        const maxPx = Number(clampMatch[3]);
        expect(minPx).toBeGreaterThanOrEqual(11);
        fontSizePx = Math.max(minPx, Math.min(maxPx, (availPx * cqi) / 100));
      } else {
        fontSizePx = Number(fsRaw.replace(/px$/, ""));
      }

      const ls = Number(lsMatch![1]);
      const pad = padMatch ? Number(padMatch[1]) : 0;
      const len = handle.trim().length;
      const advEm = estimateSyne800AdvanceEm(handle);
      const renderedPx = (advEm + len * ls + pad) * fontSizePx;
      return { fontSizePx, renderedPx, hasCqi };
    }

    // Showcase front across real card widths: 310px (net 242), 296px (net 228), 260px (net 192), 240px (net 172)
    for (const availPx of [242, 228, 192, 172]) {
      const overflows: string[] = [];
      for (const h of handles) {
        const style = getHandleFontStyle(h, "showcase");
        const { fontSizePx, renderedPx, hasCqi } = evalStyleWidthPx(style, availPx, h);
        expect(hasCqi, `${h} should use responsive cqi clamp`).toBe(true);
        expect(fontSizePx, `${h} must keep >=11px floor`).toBeGreaterThanOrEqual(11);
        if (renderedPx > availPx) {
          overflows.push(`${h}(${renderedPx.toFixed(1)}px>${availPx}px @${fontSizePx.toFixed(1)}px)`);
        }
      }
      expect(overflows, `Showcase overflow at net ${availPx}px`).toEqual([]);
    }

    // Back face must remain left-aligned (no padding-left) and fit at 310px (net 180px)
    for (const h of handles) {
      const style = getHandleFontStyle(h, "back");
      expect(style).not.toContain("padding-left:");
      const { renderedPx } = evalStyleWidthPx(style, 180, h);
      expect(renderedPx, `Back face overflow for ${h}`).toBeLessThanOrEqual(180);
    }

    // Binder compact (desktop ~220px card -> net 180px) and std (~220px card -> net 172px): zero overflow
    for (const [scale, availPx] of [
      ["compact", 180],
      ["std", 172],
    ] as const) {
      for (const h of handles) {
        const style = getHandleFontStyle(h, scale);
        const { renderedPx, fontSizePx } = evalStyleWidthPx(style, availPx, h);
        expect(fontSizePx).toBeGreaterThanOrEqual(11);
        expect(renderedPx, `${scale} overflow for ${h}`).toBeLessThanOrEqual(availPx);
      }
    }
  });
});
