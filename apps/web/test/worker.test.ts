import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import {
  PHASE1_EXPERIMENT_VERSION,
  type SurveyPayload,
  type TelemetryBatchPayload,
} from "@ow-pro-cards/core";
import { describe, expect, it } from "vitest";
import { createWorkerHandler } from "../src/worker/index.js";
import type { RateLimitBinding, WorkerEnv } from "../src/worker/types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = resolve(__dirname, "..");
const MIGRATION_SQL = readFileSync(
  join(WEB_ROOT, "migrations", "0001_telemetry.sql"),
  "utf8",
);

const SAMPLE_SID = "550e8400-e29b-41d4-a716-446655440000";

function makeValidBatch(
  overrides: Partial<TelemetryBatchPayload> = {},
): TelemetryBatchPayload {
  return {
    schema_v: 1,
    app_v: "0.1.0",
    exp_v: PHASE1_EXPERIMENT_VERSION,
    sid: SAMPLE_SID,
    is_reset_sid: false,
    lab_override: false,
    exp_arms: {
      layer_sensory: "B_sweetspot",
      layer_framing: "B_count_up",
      layer_loop: "C_full_zero_deadtime",
    },
    ctx: {
      vp: "desktop",
      input: "mouse",
      lang: "zh",
      audio: true,
      fast: false,
      reduced_motion: false,
      returning_local: false,
    },
    events: [
      {
        t_rel_ms: 0,
        type: "session_start",
        save_packs_bucket: "0",
        level_bucket: "1",
      },
      {
        t_rel_ms: 4200,
        type: "pack_open_complete",
        pack_id: "ow-core",
        pool_tier: "standard",
        batch_packs: 1,
        cards_drawn: 3,
        mode: "savor",
        tear_method: "drag",
        tear_ms: 410,
        anticipation_ms: 680,
        inter_pull_ms: null,
        max_rarity: "SR",
        new_n: 3,
        dup_n: 0,
        ssr_pity_before: 0,
        ur_pity_before: 0,
        skipped: false,
        packs_remaining_after: 5,
      },
      {
        t_rel_ms: 15000,
        type: "session_checkpoint",
        active_duration_sec: 15,
        total_packs_opened: 1,
        total_blitz_played: 0,
        end_trigger: "normal",
        final_ssr_pity: 3,
        final_ur_pity: 3,
        reason: "periodic",
      },
    ],
    ...overrides,
  };
}

function makeValidSurvey(
  overrides: Partial<SurveyPayload> = {},
): SurveyPayload {
  return {
    schema_v: 1,
    sid: SAMPLE_SID,
    exp_v: PHASE1_EXPERIMENT_VERSION,
    exp_arms: {
      layer_sensory: "B_sweetspot",
      layer_framing: "C_countdown",
      layer_loop: "C_full_zero_deadtime",
    },
    lab_override: false,
    packs_at_submit: 15,
    prompt_id: "satisfaction_p15",
    score: 5,
    ...overrides,
  };
}

interface SqliteBoundStmt {
  sql: string;
  params: unknown[];
  run(): Promise<{ success: true }>;
}

/**
 * Real in-memory SQLite adapter (via Node 25 built-in node:sqlite) implementing
 * the D1Database subset used by the Worker, with optional SQLITE_BUSY fault injection.
 */
function createRealSqliteD1(options: { failBusyCount?: number } = {}) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(MIGRATION_SQL);

  let remainingBusyFailures = options.failBusyCount ?? 0;

  const execStmt = (stmt: SqliteBoundStmt) => {
    const prepared = sqlite.prepare(stmt.sql);
    const params = stmt.params as Array<string | number | null | Uint8Array>;
    prepared.run(...params);
  };

  const d1 = {
    prepare(sql: string) {
      return {
        bind(...params: unknown[]): SqliteBoundStmt {
          return {
            sql,
            params,
            async run() {
              if (remainingBusyFailures > 0) {
                remainingBusyFailures -= 1;
                throw new Error("D1_ERROR: SQLITE_BUSY: database is locked");
              }
              execStmt({ sql, params, run: async () => ({ success: true }) });
              return { success: true };
            },
          };
        },
      };
    },
    async batch(statements: SqliteBoundStmt[]) {
      if (remainingBusyFailures > 0) {
        remainingBusyFailures -= 1;
        throw new Error("D1_ERROR: SQLITE_BUSY: database is locked");
      }
      sqlite.exec("BEGIN");
      try {
        for (const stmt of statements) {
          execStmt(stmt);
        }
        sqlite.exec("COMMIT");
      } catch (err) {
        sqlite.exec("ROLLBACK");
        throw err;
      }
      return statements.map(() => ({ success: true }));
    },
  } as unknown as D1Database;

  return { sqlite, d1 };
}

function createRateLimiter(limit: number): RateLimitBinding {
  const counts = new Map<string, number>();
  return {
    async limit({ key }: { key: string }) {
      const next = (counts.get(key) ?? 0) + 1;
      counts.set(key, next);
      return { success: next <= limit };
    },
  };
}

function createTestEnv(options: {
  failBusyCount?: number;
  eventLimit?: number;
  feedbackLimit?: number;
  globalLimit?: number;
} = {}) {
  const { sqlite, d1 } = createRealSqliteD1({
    failBusyCount: options.failBusyCount,
  });
  let assetFetchCount = 0;

  const env: WorkerEnv = {
    TELEMETRY_DB: d1,
    EVENT_RL_SESSION: createRateLimiter(options.eventLimit ?? 15),
    FEEDBACK_RL_SESSION: createRateLimiter(options.feedbackLimit ?? 3),
    GLOBAL_EVENTS_RL: createRateLimiter(options.globalLimit ?? 600),
    ASSETS: {
      async fetch(input: RequestInfo | URL) {
        assetFetchCount += 1;
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        return new Response(`asset:${new URL(url).pathname}`, { status: 200 });
      },
    } as unknown as Fetcher,
  };

  const sleepCalls: number[] = [];
  const handler = createWorkerHandler({
    now: () => new Date("2026-12-06T19:30:00.000Z"),
    retryOptions: {
      sleep: async (ms: number) => {
        sleepCalls.push(ms);
      },
    },
  });

  return {
    sqlite,
    env,
    handler,
    sleepCalls,
    getAssetFetchCount: () => assetFetchCount,
    invoke: (request: Request) =>
      handler.fetch!(
        request as unknown as Request<unknown, IncomingRequestCfProperties>,
        env,
        {} as ExecutionContext,
      ),
  };
}

function expectHardSecurityHeaders(
  res: Response,
  expectedCacheControl = "no-store",
) {
  const hsts = res.headers.get("Strict-Transport-Security") ?? "";
  expect(hsts).toBe("max-age=31536000");
  expect(hsts.toLowerCase()).not.toContain("includesubdomains");
  expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(res.headers.get("X-Frame-Options")).toBe("DENY");
  expect(res.headers.get("Referrer-Policy")).toBe("no-referrer");
  expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
  expect(res.headers.get("Cache-Control")).toBe(expectedCacheControl);
}

function collectFilesRecursively(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectFilesRecursively(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

describe("D1 SQLite 0001_telemetry.sql migration & EXPLAIN QUERY PLAN", () => {
  it("applies idempotently and proves indexed lookups (zero full table scan)", () => {
    const { sqlite } = createRealSqliteD1();
    // Re-applying migration must succeed cleanly (IF NOT EXISTS idempotency).
    expect(() => sqlite.exec(MIGRATION_SQL)).not.toThrow();

    // Ensure no sqlite_sequence table exists (proves zero AUTOINCREMENT write amplification).
    const seqTable = sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sqlite_sequence'")
      .get();
    expect(seqTable).toBeUndefined();

    // Verify EXPLAIN QUERY PLAN uses covering indexes & WITHOUT ROWID primary key.
    const batchPlan = sqlite
      .prepare(
        "EXPLAIN QUERY PLAN SELECT id, event_count FROM telemetry_batches WHERE utc_date = ? AND sid = ?",
      )
      .all("2026-12-06", SAMPLE_SID) as Array<{ detail: string }>;
    const batchPlanText = batchPlan.map((r) => r.detail).join(" | ");
    expect(batchPlanText).toContain("idx_telemetry_batches_date_sid");
    expect(batchPlanText).not.toMatch(/\bSCAN\b/);

    const surveyPlan = sqlite
      .prepare(
        "EXPLAIN QUERY PLAN SELECT id, score FROM survey_responses WHERE utc_date = ? AND prompt_id = ?",
      )
      .all("2026-12-06", "satisfaction_p15") as Array<{ detail: string }>;
    const surveyPlanText = surveyPlan.map((r) => r.detail).join(" | ");
    expect(surveyPlanText).toContain("idx_survey_responses_date_prompt");
    expect(surveyPlanText).not.toMatch(/\bSCAN\b/);

    const summaryPlan = sqlite
      .prepare("EXPLAIN QUERY PLAN SELECT packs_opened FROM session_summaries WHERE sid = ?")
      .all(SAMPLE_SID) as Array<{ detail: string }>;
    const summaryPlanText = summaryPlan.map((r) => r.detail).join(" | ");
    expect(summaryPlanText).toMatch(/SEARCH session_summaries USING PRIMARY KEY/);
    expect(summaryPlanText).not.toMatch(/\bSCAN\b/);
  });
});

describe("Edge Worker API endpoints, security headers & guards", () => {
  it("GET /api/v1/health & /api/v1/config return JSON with full security headers", async () => {
    const { invoke } = createTestEnv();
    const healthRes = await invoke(
      new Request("https://ow-cards.tnyh0330.com/api/v1/health"),
    );
    expect(healthRes.status).toBe(200);
    expectHardSecurityHeaders(healthRes, "no-store");
    expect(await healthRes.json()).toEqual({
      ok: true,
      service: "ow-pro-cards",
      domain: "ow-cards.tnyh0330.com",
    });

    const cfgRes = await invoke(
      new Request("https://ow-cards.tnyh0330.com/api/v1/config"),
    );
    expect(cfgRes.status).toBe(200);
    expectHardSecurityHeaders(cfgRes, "public, max-age=300");
    const cfg = (await cfgRes.json()) as { ok: boolean; exp_v: string; layers: unknown[] };
    expect(cfg.ok).toBe(true);
    expect(cfg.exp_v).toBe(PHASE1_EXPERIMENT_VERSION);
    expect(cfg.layers.length).toBe(3);
  });

  it("POST /api/v1/events accepts valid same-origin batch, persists to SQLite, and upserts session_summaries", async () => {
    const { invoke, sqlite } = createTestEnv();

    const req1 = new Request("https://ow-cards.tnyh0330.com/api/v1/events", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://ow-cards.tnyh0330.com",
        "Sec-Fetch-Site": "same-origin",
      },
      body: JSON.stringify(makeValidBatch()),
    });
    const res1 = await invoke(req1);
    expect(res1.status).toBe(202);
    expectHardSecurityHeaders(res1);
    expect(await res1.json()).toEqual({ ok: true, accepted: 3 });

    // Second batch with lab_override=true should permanently stick lab_override=1 and increment counters
    const req2 = new Request("https://ow-cards.tnyh0330.com/api/v1/events", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://ow-cards.tnyh0330.com",
        "Sec-Fetch-Site": "same-origin",
      },
      body: JSON.stringify(makeValidBatch({ lab_override: true })),
    });
    const res2 = await invoke(req2);
    expect(res2.status).toBe(202);

    const batches = sqlite
      .prepare("SELECT utc_date, utc_hour, event_count FROM telemetry_batches WHERE sid = ?")
      .all(SAMPLE_SID) as Array<{ utc_date: string; utc_hour: number; event_count: number }>;
    expect(batches).toHaveLength(2);
    expect(batches[0]).toEqual({ utc_date: "2026-12-06", utc_hour: 19, event_count: 3 });

    const summary = sqlite
      .prepare("SELECT batches_n, events_n, packs_opened, lab_override, max_active_ms FROM session_summaries WHERE sid = ?")
      .get(SAMPLE_SID) as {
      batches_n: number;
      events_n: number;
      packs_opened: number;
      lab_override: number;
      max_active_ms: number;
    };
    expect(summary).toEqual({
      batches_n: 2,
      events_n: 6,
      packs_opened: 2,
      lab_override: 1,
      max_active_ms: 15000,
    });
  });

  it("allows localhost dev & wrangler dev --local rewritten HTTP origin while blocking forged/production loopback origins with 403", async () => {
    const { invoke } = createTestEnv();
    const payload = JSON.stringify(makeValidBatch());

    // 1. Direct local vite dev -> localhost allowed
    const devRes = await invoke(
      new Request("http://127.0.0.1:5173/api/v1/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://127.0.0.1:5173",
          "Sec-Fetch-Site": "same-origin",
        },
        body: payload,
      }),
    );
    expect(devRes.status).toBe(202);

    // 2. wrangler dev --local rewrites request.url and Origin to http://ow-cards.tnyh0330.com (no cf-ray)
    for (const localDevOrigin of ["http://ow-cards.tnyh0330.com", "http://127.0.0.1:8789"]) {
      const wranglerDevRes = await invoke(
        new Request("http://ow-cards.tnyh0330.com/api/v1/events", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: localDevOrigin,
            "Sec-Fetch-Site": "same-origin",
          },
          body: payload,
        }),
      );
      expect(wranglerDevRes.status).toBe(202);
    }

    // 3. Rewritten HTTP host with cf-ray (real edge) or missing Sec-Fetch-Site -> 403
    const edgeRayBlocked = await invoke(
      new Request("http://ow-cards.tnyh0330.com/api/v1/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://ow-cards.tnyh0330.com",
          "Sec-Fetch-Site": "same-origin",
          "cf-ray": "999999999999-EWR",
        },
        body: payload,
      }),
    );
    expect(edgeRayBlocked.status).toBe(403);
    expectHardSecurityHeaders(edgeRayBlocked);

    const noFetchMetaBlocked = await invoke(
      new Request("http://ow-cards.tnyh0330.com/api/v1/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://ow-cards.tnyh0330.com",
        },
        body: payload,
      }),
    );
    expect(noFetchMetaBlocked.status).toBe(403);
    expectHardSecurityHeaders(noFetchMetaBlocked);

    // 4. Production HTTPS must reject evil origin, http downgrade origin, parent same-site origin, localhost origin, and bare requests -> 403
    const forbiddenCases: Array<Record<string, string>> = [
      { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" },
      { Origin: "http://ow-cards.tnyh0330.com", "Sec-Fetch-Site": "same-origin" },
      { Origin: "https://tnyh0330.com", "Sec-Fetch-Site": "same-site" },
      { Origin: "http://127.0.0.1:5173", "Sec-Fetch-Site": "same-origin" },
      { Origin: "http://localhost:8789", "Sec-Fetch-Site": "same-origin" },
      { "Sec-Fetch-Site": "cross-site" },
      {},
    ];
    for (const headers of forbiddenCases) {
      const res = await invoke(
        new Request("https://ow-cards.tnyh0330.com/api/v1/events", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...headers },
          body: payload,
        }),
      );
      expect(res.status).toBe(403);
      expectHardSecurityHeaders(res);
    }
  });

  it("rejects >24KB payloads with 413 and unlisted PII fields with 400", async () => {
    const { invoke } = createTestEnv();

    // >24KB payload -> 413
    const oversized = "x".repeat(25 * 1024);
    const res413 = await invoke(
      new Request("https://ow-cards.tnyh0330.com/api/v1/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://ow-cards.tnyh0330.com",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify({ pad: oversized }),
      }),
    );
    expect(res413.status).toBe(413);
    expectHardSecurityHeaders(res413);

    // Extra PII key -> 400
    const piiBatch = { ...makeValidBatch(), email: "leak@example.com" };
    const res400 = await invoke(
      new Request("https://ow-cards.tnyh0330.com/api/v1/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://ow-cards.tnyh0330.com",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify(piiBatch),
      }),
    );
    expect(res400.status).toBe(400);
    expectHardSecurityHeaders(res400);
  });

  it("enforces session & global rate limits with 429 + Retry-After", async () => {
    const { invoke } = createTestEnv({ eventLimit: 1 });
    const makeReq = () =>
      new Request("https://ow-cards.tnyh0330.com/api/v1/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://ow-cards.tnyh0330.com",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify(makeValidBatch()),
      });

    const first = await invoke(makeReq());
    expect(first.status).toBe(202);

    const second = await invoke(makeReq());
    expect(second.status).toBe(429);
    expect(second.headers.get("Retry-After")).toBe("60");
    expectHardSecurityHeaders(second);
  });

  it("retries SQLITE_BUSY up to 3 times with [25, 75, 175]ms backoff and succeeds on attempt 4", async () => {
    const { invoke, sleepCalls, sqlite } = createTestEnv({ failBusyCount: 3 });

    const res = await invoke(
      new Request("https://ow-cards.tnyh0330.com/api/v1/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://ow-cards.tnyh0330.com",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify(makeValidBatch()),
      }),
    );
    expect(res.status).toBe(202);
    expect(sleepCalls).toEqual([25, 75, 175]);
    const row = sqlite.prepare("SELECT COUNT(*) AS n FROM telemetry_batches").get() as { n: number };
    expect(row.n).toBe(1);

    // Exhausted retries (4 busy failures > 3 retries) returns 503 cleanly with security headers
    const exhausted = createTestEnv({ failBusyCount: 4 });
    const res503 = await exhausted.invoke(
      new Request("https://ow-cards.tnyh0330.com/api/v1/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://ow-cards.tnyh0330.com",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify(makeValidBatch()),
      }),
    );
    expect(res503.status).toBe(503);
    expect(exhausted.sleepCalls).toEqual([25, 75, 175]);
    expectHardSecurityHeaders(res503);
  });

  it("POST /api/v1/feedback validates, rate-limits, and writes survey_responses", async () => {
    const { invoke, sqlite } = createTestEnv({ feedbackLimit: 1 });
    const req = new Request("https://ow-cards.tnyh0330.com/api/v1/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://ow-cards.tnyh0330.com",
        "Sec-Fetch-Site": "same-origin",
      },
      body: JSON.stringify(makeValidSurvey()),
    });
    const res = await invoke(req);
    expect(res.status).toBe(202);
    expectHardSecurityHeaders(res);

    const saved = sqlite
      .prepare("SELECT utc_date, prompt_id, score, stop_reason_code FROM survey_responses WHERE sid = ?")
      .get(SAMPLE_SID) as {
      utc_date: string;
      prompt_id: string;
      score: number;
      stop_reason_code: string | null;
    };
    expect(saved).toEqual({
      utc_date: "2026-12-06",
      prompt_id: "satisfaction_p15",
      score: 5,
      stop_reason_code: null,
    });

    // Second feedback within window hits FEEDBACK_RL_SESSION -> 429
    const limited = await invoke(
      new Request("https://ow-cards.tnyh0330.com/api/v1/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://ow-cards.tnyh0330.com",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify(makeValidSurvey({ prompt_id: "exit_survey", stop_reason_code: "curious_done" })),
      }),
    );
    expect(limited.status).toBe(429);
    expectHardSecurityHeaders(limited);

    // Extra PII key -> 400
    const badSurvey = await invoke(
      new Request("https://ow-cards.tnyh0330.com/api/v1/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://ow-cards.tnyh0330.com",
          "Sec-Fetch-Site": "same-origin",
        },
        body: JSON.stringify({ ...makeValidSurvey(), comment: "free text pii" }),
      }),
    );
    expect(badSurvey.status).toBe(400);
    expectHardSecurityHeaders(badSurvey);
  });

  it("returns 404 JSON on unknown /api/* and true 404 text/plain (never env.ASSETS fallback) on missing non-API paths", async () => {
    const { invoke, getAssetFetchCount } = createTestEnv();

    const notFound = await invoke(
      new Request("https://ow-cards.tnyh0330.com/api/v1/unknown"),
    );
    expect(notFound.status).toBe(404);
    expectHardSecurityHeaders(notFound);

    const methodNotAllowed = await invoke(
      new Request("https://ow-cards.tnyh0330.com/api/v1/events", { method: "GET" }),
    );
    expect(methodNotAllowed.status).toBe(405);
    expectHardSecurityHeaders(methodNotAllowed);

    // Missing static chunks & non-navigate paths reaching the User Worker must return true 404 + no-store
    // instead of invoking env.ASSETS.fetch() (which would bypass Router's Sec-Fetch-Mode: navigate guard).
    const missingAsset = await invoke(
      new Request("https://ow-cards.tnyh0330.com/assets/nonexistent-chunk.js", {
        headers: { "Sec-Fetch-Mode": "cors" },
      }),
    );
    expect(missingAsset.status).toBe(404);
    expect(missingAsset.headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
    expectHardSecurityHeaders(missingAsset, "no-store");
    expect(await missingAsset.text()).toBe("Not Found");
    expect(getAssetFetchCount()).toBe(0);
  });
});

describe("Privacy & Route B1 production configuration invariants", () => {
  it("contains ZERO client IP header references across apps/web/src", () => {
    const forbiddenPattern = new RegExp(
      ["cf-connecting-ip", "x-forwarded-for", "true-client-ip"].join("|"),
      "i",
    );
    const srcFiles = collectFilesRecursively(join(WEB_ROOT, "src"));
    expect(srcFiles.length).toBeGreaterThan(0);
    for (const file of srcFiles) {
      const content = readFileSync(file, "utf8");
      expect(
        forbiddenPattern.test(content),
        `Forbidden IP header reference found in ${file}`,
      ).toBe(false);
    }
  });

  it("locks Route B1 wrangler.jsonc and public/_headers security baselines", () => {
    const rawWrangler = readFileSync(join(WEB_ROOT, "wrangler.jsonc"), "utf8");
    const jsonText = rawWrangler.replace(/^\s*\/\/.*$/gm, "");
    const cfg = JSON.parse(jsonText) as {
      name: string;
      workers_dev: boolean;
      preview_urls: boolean;
      routes: Array<{ pattern: string; custom_domain: boolean }>;
      assets: { not_found_handling: string; run_worker_first: boolean };
      observability: { enabled: boolean };
      ratelimits: Array<{ name: string; simple: { limit: number; period: number } }>;
    };

    expect(cfg.name).toBe("ow-pro-cards");
    expect(cfg.workers_dev).toBe(false);
    expect(cfg.preview_urls).toBe(false);
    expect(cfg.routes).toEqual([
      { pattern: "ow-cards.tnyh0330.com", custom_domain: true },
    ]);
    expect(cfg.assets.not_found_handling).toBe("single-page-application");
    expect(cfg.assets.run_worker_first).toBe(false);
    expect(cfg.observability.enabled).toBe(false);
    expect(cfg.ratelimits.map((r) => r.name)).toEqual([
      "EVENT_RL_SESSION",
      "FEEDBACK_RL_SESSION",
      "GLOBAL_EVENTS_RL",
    ]);

    const headersFile = readFileSync(join(WEB_ROOT, "public", "_headers"), "utf8");
    expect(headersFile).toContain("Strict-Transport-Security: max-age=31536000");
    expect(headersFile.toLowerCase()).not.toContain("includesubdomains");
    expect(headersFile).toContain("script-src 'self'");
    expect(headersFile).toContain("connect-src 'self'");
    expect(headersFile).toContain("font-src 'self'");
    expect(headersFile).toContain("X-Frame-Options: DENY");
    expect(headersFile).toContain("Referrer-Policy: no-referrer");
    expect(headersFile).toContain("Cache-Control: public, max-age=31536000, immutable");
    // Ensure X-Content-Type-Options: nosniff is declared exactly once (under /*) to prevent duplicate response headers.
    const nosniffMatches = headersFile.match(/X-Content-Type-Options:\s*nosniff/gi) ?? [];
    expect(nosniffMatches).toHaveLength(1);
  });
});
