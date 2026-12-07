import {
  MAX_TELEMETRY_BATCH_BYTES,
  PHASE1_EXPERIMENT_LAYERS,
  PHASE1_EXPERIMENT_VERSION,
  validateSurveyPayload,
  validateTelemetryBatch,
} from "@ow-pro-cards/core";
import { insertSurveyResponse, insertTelemetryBatch, type RetryOptions } from "./db.js";
import { jsonResponse, verifySameOrigin, withSecurityHeaders } from "./security.js";
import type { WorkerEnv } from "./types.js";

const DOMAIN_HOST = "ow-cards.tnyh0330.com";
const SERVICE_NAME = "ow-pro-cards";

export interface WorkerRuntimeOptions {
  now?: () => Date;
  retryOptions?: RetryOptions;
}

async function readLimitedJsonBody(
  request: Request,
  maxBytes: number,
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; status: 400 | 413; error: string }
> {
  const declaredLength = request.headers.get("Content-Length");
  if (declaredLength !== null) {
    const parsedLength = Number(declaredLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      return { ok: false, status: 413, error: "PAYLOAD_TOO_LARGE" };
    }
  }

  let buffer: ArrayBuffer;
  try {
    buffer = await request.arrayBuffer();
  } catch {
    return { ok: false, status: 400, error: "INVALID_BODY" };
  }

  if (buffer.byteLength === 0) {
    return { ok: false, status: 400, error: "EMPTY_BODY" };
  }
  if (buffer.byteLength > maxBytes) {
    return { ok: false, status: 413, error: "PAYLOAD_TOO_LARGE" };
  }

  try {
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(buffer);
    return { ok: true, data: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400, error: "INVALID_JSON" };
  }
}

async function handleEventsPost(
  request: Request,
  env: WorkerEnv,
  runtime: WorkerRuntimeOptions,
): Promise<Response> {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return jsonResponse(
      { ok: false, error: originCheck.reason ?? "FORBIDDEN_ORIGIN" },
      403,
    );
  }

  const parsedBody = await readLimitedJsonBody(request, MAX_TELEMETRY_BATCH_BYTES);
  if (!parsedBody.ok) {
    return jsonResponse({ ok: false, error: parsedBody.error }, parsedBody.status);
  }

  const validation = validateTelemetryBatch(parsedBody.data);
  if (!validation.ok) {
    const status = validation.errorCode === "PAYLOAD_TOO_LARGE" ? 413 : 400;
    return jsonResponse(
      { ok: false, error: validation.errorCode, message: validation.message },
      status,
    );
  }

  const [sessionRl, globalRl] = await Promise.all([
    env.EVENT_RL_SESSION.limit({ key: `sess:${validation.payload.sid}` }),
    env.GLOBAL_EVENTS_RL.limit({ key: "global" }),
  ]);
  if (!sessionRl.success || !globalRl.success) {
    return jsonResponse(
      { ok: false, error: "RATE_LIMITED" },
      429,
      { extraHeaders: { "Retry-After": "60" } },
    );
  }

  try {
    const now = runtime.now ? runtime.now() : new Date();
    await insertTelemetryBatch(
      env.TELEMETRY_DB,
      validation.payload,
      now,
      runtime.retryOptions,
    );
  } catch {
    return jsonResponse({ ok: false, error: "STORAGE_UNAVAILABLE" }, 503);
  }

  return jsonResponse(
    { ok: true, accepted: validation.payload.events.length },
    202,
  );
}

async function handleFeedbackPost(
  request: Request,
  env: WorkerEnv,
  runtime: WorkerRuntimeOptions,
): Promise<Response> {
  const originCheck = verifySameOrigin(request);
  if (!originCheck.ok) {
    return jsonResponse(
      { ok: false, error: originCheck.reason ?? "FORBIDDEN_ORIGIN" },
      403,
    );
  }

  const parsedBody = await readLimitedJsonBody(request, MAX_TELEMETRY_BATCH_BYTES);
  if (!parsedBody.ok) {
    return jsonResponse({ ok: false, error: parsedBody.error }, parsedBody.status);
  }

  const validation = validateSurveyPayload(parsedBody.data);
  if (!validation.ok) {
    const status = validation.errorCode === "PAYLOAD_TOO_LARGE" ? 413 : 400;
    return jsonResponse(
      { ok: false, error: validation.errorCode, message: validation.message },
      status,
    );
  }

  const [sessionRl, globalRl] = await Promise.all([
    env.FEEDBACK_RL_SESSION.limit({ key: `fb:${validation.payload.sid}` }),
    env.GLOBAL_EVENTS_RL.limit({ key: "global" }),
  ]);
  if (!sessionRl.success || !globalRl.success) {
    return jsonResponse(
      { ok: false, error: "RATE_LIMITED" },
      429,
      { extraHeaders: { "Retry-After": "60" } },
    );
  }

  try {
    const now = runtime.now ? runtime.now() : new Date();
    await insertSurveyResponse(
      env.TELEMETRY_DB,
      validation.payload,
      now,
      runtime.retryOptions,
    );
  } catch {
    return jsonResponse({ ok: false, error: "STORAGE_UNAVAILABLE" }, 503);
  }

  return jsonResponse({ ok: true }, 202);
}

export function createWorkerHandler(
  runtime: WorkerRuntimeOptions = {},
): ExportedHandler<WorkerEnv> {
  return {
    async fetch(request: Request, env: WorkerEnv): Promise<Response> {
      const url = new URL(request.url);
      const { pathname } = url;

      if (pathname === "/api/v1/health") {
        if (request.method !== "GET" && request.method !== "HEAD") {
          return jsonResponse({ ok: false, error: "METHOD_NOT_ALLOWED" }, 405, {
            extraHeaders: { Allow: "GET, HEAD" },
          });
        }
        return jsonResponse(
          { ok: true, service: SERVICE_NAME, domain: DOMAIN_HOST },
          200,
        );
      }

      if (pathname === "/api/v1/config") {
        if (request.method !== "GET" && request.method !== "HEAD") {
          return jsonResponse({ ok: false, error: "METHOD_NOT_ALLOWED" }, 405, {
            extraHeaders: { Allow: "GET, HEAD" },
          });
        }
        return jsonResponse(
          {
            ok: true,
            exp_v: PHASE1_EXPERIMENT_VERSION,
            layers: PHASE1_EXPERIMENT_LAYERS,
          },
          200,
          { cacheControl: "public, max-age=300" },
        );
      }

      if (pathname === "/api/v1/events") {
        if (request.method !== "POST") {
          return jsonResponse({ ok: false, error: "METHOD_NOT_ALLOWED" }, 405, {
            extraHeaders: { Allow: "POST" },
          });
        }
        return handleEventsPost(request, env, runtime);
      }

      if (pathname === "/api/v1/feedback") {
        if (request.method !== "POST") {
          return jsonResponse({ ok: false, error: "METHOD_NOT_ALLOWED" }, 405, {
            extraHeaders: { Allow: "POST" },
          });
        }
        return handleFeedbackPost(request, env, runtime);
      }

      if (pathname.startsWith("/api/")) {
        return jsonResponse({ ok: false, error: "NOT_FOUND" }, 404);
      }

      // Existing static files and Sec-Fetch-Mode: navigate SPA routes are already served
      // directly by Cloudflare's static-assets Router Worker (0 Worker quota, _headers applied).
      // Any non-API request that falls through here (e.g. missing hashed /assets/*.js or bare curl)
      // must return a true 404 with no-store rather than calling env.ASSETS.fetch(), which would
      // bypass the Router's navigate guard and serve index.html as 200 immutable.
      return withSecurityHeaders(
        new Response("Not Found", {
          status: 404,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        }),
        { cacheControl: "no-store" },
      );
    },
  };
}

export default createWorkerHandler();
