import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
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

describe("Web frontend hygiene, CSP & privacy invariants", () => {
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

  it("keeps all portfolio return links to tnyh0330.com same-tab (no target=_blank)", () => {
    const files = walkFiles(join(WEB_ROOT, "src"));
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      const anchorMatches = text.match(/<a\b[^>]*tnyh0330\.com[^>]*>/g) ?? [];
      for (const tag of anchorMatches) {
        expect(tag, `${file} return link must open in same tab`).not.toMatch(
          /target\s*=\s*["']_blank["']/i,
        );
      }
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
});
