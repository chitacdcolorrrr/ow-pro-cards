import type { SurveyPayload, TelemetryBatchPayload } from "@ow-pro-cards/core";

export const SQLITE_BUSY_RETRY_DELAYS_MS = [25, 75, 175] as const;

export interface RetryOptions {
  delaysMs?: readonly number[];
  sleep?: (ms: number) => Promise<void>;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isSqliteBusyError(error: unknown): boolean {
  const parts: string[] = [];
  let cursor: unknown = error;
  for (let depth = 0; depth < 4 && cursor !== null && cursor !== undefined; depth += 1) {
    if (cursor instanceof Error) {
      parts.push(cursor.message);
      cursor = (cursor as { cause?: unknown }).cause;
    } else {
      parts.push(String(cursor));
      break;
    }
  }
  const combined = parts.join(" ").toLowerCase();
  return (
    combined.includes("sqlite_busy") ||
    combined.includes("database is locked") ||
    combined.includes("database table is locked")
  );
}

/**
 * Execute a D1 write operation with 3-attempt exponential backoff on SQLITE_BUSY.
 * Delays default to [25ms, 75ms, 175ms] per ADR-001 patch P8.
 */
export async function withSqliteBusyRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const delays = options.delaysMs ?? SQLITE_BUSY_RETRY_DELAYS_MS;
  const sleep = options.sleep ?? defaultSleep;

  let attempt = 0;
  for (;;) {
    try {
      return await operation();
    } catch (err) {
      if (!isSqliteBusyError(err) || attempt >= delays.length) {
        throw err;
      }
      const delayMs = delays[attempt] ?? 175;
      attempt += 1;
      await sleep(delayMs);
    }
  }
}

function toCoarseUtcTimestamp(now: Date): { utcDate: string; utcHour: number } {
  const iso = now.toISOString();
  return {
    utcDate: iso.slice(0, 10),
    utcHour: now.getUTCHours(),
  };
}

function summarizeBatchMetrics(payload: TelemetryBatchPayload): {
  packsOpenedDelta: number;
  maxActiveMs: number;
  anomalousFlag: 0 | 1;
} {
  let packsOpenedDelta = 0;
  let maxActiveMs = 0;
  let rapidOpenCount = 0;

  for (const ev of payload.events) {
    if (ev.type === "pack_open_complete") {
      packsOpenedDelta += ev.batch_packs;
      if (ev.inter_pull_ms !== null && ev.inter_pull_ms < 50) {
        rapidOpenCount += 1;
      }
    } else if (ev.type === "session_checkpoint") {
      const activeMs = ev.active_duration_sec * 1000;
      if (activeMs > maxActiveMs) {
        maxActiveMs = activeMs;
      }
    }
  }

  return {
    packsOpenedDelta,
    maxActiveMs,
    anomalousFlag: rapidOpenCount >= 5 ? 1 : 0,
  };
}

export async function insertTelemetryBatch(
  db: D1Database,
  payload: TelemetryBatchPayload,
  now: Date = new Date(),
  retryOptions: RetryOptions = {},
): Promise<void> {
  const { utcDate, utcHour } = toCoarseUtcTimestamp(now);
  const expArmsJson = JSON.stringify(payload.exp_arms);
  const ctxJson = JSON.stringify(payload.ctx);
  const eventsJson = JSON.stringify(payload.events);
  const { packsOpenedDelta, maxActiveMs, anomalousFlag } =
    summarizeBatchMetrics(payload);

  const insertBatchStmt = db
    .prepare(
      `INSERT INTO telemetry_batches (
        utc_date, utc_hour, sid, exp_v, exp_arms_json, ctx_json, event_count, events_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      utcDate,
      utcHour,
      payload.sid,
      payload.exp_v,
      expArmsJson,
      ctxJson,
      payload.events.length,
      eventsJson,
    );

  const upsertSummaryStmt = db
    .prepare(
      `INSERT INTO session_summaries (
        sid, first_utc_date, exp_v, exp_arms_json, vp,
        is_reset_sid, lab_override, batches_n, events_n,
        packs_opened, max_active_ms, anomalous_flag
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
      ON CONFLICT(sid) DO UPDATE SET
        lab_override = MAX(session_summaries.lab_override, excluded.lab_override),
        batches_n = session_summaries.batches_n + 1,
        events_n = session_summaries.events_n + excluded.events_n,
        packs_opened = session_summaries.packs_opened + excluded.packs_opened,
        max_active_ms = MAX(session_summaries.max_active_ms, excluded.max_active_ms),
        anomalous_flag = MAX(session_summaries.anomalous_flag, excluded.anomalous_flag)`,
    )
    .bind(
      payload.sid,
      utcDate,
      payload.exp_v,
      expArmsJson,
      payload.ctx.vp,
      payload.is_reset_sid ? 1 : 0,
      payload.lab_override ? 1 : 0,
      payload.events.length,
      packsOpenedDelta,
      maxActiveMs,
      anomalousFlag,
    );

  await withSqliteBusyRetry(
    () => db.batch([insertBatchStmt, upsertSummaryStmt]),
    retryOptions,
  );
}

export async function insertSurveyResponse(
  db: D1Database,
  payload: SurveyPayload,
  now: Date = new Date(),
  retryOptions: RetryOptions = {},
): Promise<void> {
  const { utcDate } = toCoarseUtcTimestamp(now);
  const expArmsJson = JSON.stringify(payload.exp_arms);

  const stmt = db
    .prepare(
      `INSERT INTO survey_responses (
        utc_date, sid, exp_v, exp_arms_json, lab_override,
        packs_at_submit, prompt_id, score, stop_reason_code
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      utcDate,
      payload.sid,
      payload.exp_v,
      expArmsJson,
      payload.lab_override ? 1 : 0,
      payload.packs_at_submit,
      payload.prompt_id,
      payload.score,
      payload.stop_reason_code ?? null,
    );

  await withSqliteBusyRetry(() => stmt.run(), retryOptions);
}
