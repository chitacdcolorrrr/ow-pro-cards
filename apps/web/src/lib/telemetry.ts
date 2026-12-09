import {
  PHASE1_EXPERIMENT_VERSION,
  assignExperimentArms,
} from "@ow-pro-cards/core/experiments";
import {
  MAX_TELEMETRY_BATCH_EVENTS,
  TELEMETRY_FLUSH_EVENT_THRESHOLD,
  TELEMETRY_FLUSH_INTERVAL_MS,
  utf8ByteLength,
} from "@ow-pro-cards/core/initial-state";
import type {
  DrawExpectationSample,
  ExperimentArms,
  MicroLoopObservation,
  PackObservation,
  SurveyPayload,
  TelemetryBatchPayload,
  TelemetryContext,
  TelemetryEvent,
} from "@ow-pro-cards/core";

type TelemetryValidatorMod = typeof import("@ow-pro-cards/core/telemetry");
let validatorModCache: TelemetryValidatorMod | null = null;
let validatorModPromise: Promise<TelemetryValidatorMod> | null = null;

function loadTelemetryValidators(): Promise<TelemetryValidatorMod> {
  if (validatorModCache) return Promise.resolve(validatorModCache);
  validatorModPromise ??= import("@ow-pro-cards/core/telemetry").then((mod) => {
    validatorModCache = mod;
    return mod;
  });
  return validatorModPromise;
}

export type BatchDeliveryStatus =
  | "queued"
  | "sent"
  | "dry_run"
  | "dropped_offline"
  | "self_test_ok"
  | "self_test_err";

export interface InspectorBatchRecord {
  id: string;
  atMs: number;
  status: BatchDeliveryStatus;
  httpStatus?: number;
  payload: TelemetryBatchPayload;
  byteLength: number;
}

export interface InspectorEventRecord {
  seq: number;
  atMs: number;
  event: TelemetryEvent;
  status: "queued" | "sent" | "dry_run" | "dropped";
}

function generateMemoryUuidV4(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function detectGpcEnabled(): boolean {
  if (typeof navigator === "undefined") return false;
  return Boolean(
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl === true,
  );
}

interface BrowserViewportHost {
  innerWidth?: number;
  matchMedia?: (query: string) => { matches: boolean };
}

function postJsonKeepalive(url: string, body: string): Promise<Response> {
  const init: Record<string, unknown> = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
    credentials: "omit",
  };
  return fetch(url, init as RequestInit);
}

export function detectTelemetryContext(params: {
  audioOn: boolean;
  fastMode: boolean;
  returningLocal: boolean;
  locale?: "zh" | "en" | "es";
}): TelemetryContext {
  const host = globalThis as BrowserViewportHost;
  const width = typeof host.innerWidth === "number" ? host.innerWidth : 1280;
  const vp: TelemetryContext["vp"] =
    width < 640 ? "mobile" : width < 1024 ? "tablet" : "desktop";

  let input: TelemetryContext["input"] = "mouse";
  if (typeof host.matchMedia === "function") {
    const coarse = host.matchMedia("(pointer: coarse)").matches;
    const fine = host.matchMedia("(any-pointer: fine)").matches;
    if (coarse && fine) input = "hybrid";
    else if (coarse) input = "touch";
  }

  let lang: TelemetryContext["lang"];
  if (params.locale) {
    lang = params.locale;
  } else {
    const navLang =
      typeof navigator !== "undefined" && navigator.language
        ? navigator.language.toLowerCase()
        : "en";
    lang = navLang.startsWith("zh")
      ? "zh"
      : navLang.startsWith("es")
        ? "es"
        : navLang.startsWith("en")
          ? "en"
          : "other";
  }

  const reducedMotion =
    typeof host.matchMedia === "function"
      ? host.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;

  return {
    vp,
    input,
    lang,
    audio: params.audioOn,
    fast: params.fastMode,
    reduced_motion: reducedMotion,
    returning_local: params.returningLocal,
  };
}

export interface TelemetryClientOptions {
  appVersion?: string;
  initialDryRun?: boolean;
  initialLabOverride?: boolean;
  initialEnabled?: boolean;
  getContext: () => TelemetryContext;
  onChange?: () => void;
}

/**
 * Pure in-memory privacy-first telemetry client:
 * - Zero bytes written to localStorage / sessionStorage / cookies
 * - Respects navigator.globalPrivacyControl automatically
 * - Enforces strict telemetryDryRun (zero network calls in reviewer preview mode)
 * - Powers the glass-box Live Telemetry Inspector ring buffer
 */
export class TelemetryClient {
  readonly appVersion: string;
  readonly gpcDetected: boolean;
  private startedAt = Date.now();
  private sid: string;
  private isResetSid = false;
  private labOverride: boolean;
  private dryRun: boolean;
  private enabled: boolean;
  private arms: ExperimentArms;
  private queue: TelemetryEvent[] = [];
  private eventSeq = 0;
  private eventLog: InspectorEventRecord[] = [];
  private batchLog: InspectorBatchRecord[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private getContext: () => TelemetryContext;
  private onChange?: () => void;

  // Local-only behavioral observations for the 22-pack Psych Debriefing Card
  private packObservations: PackObservation[] = [];
  private microLoopObservations: MicroLoopObservation[] = [];
  private drawSamples: DrawExpectationSample[] = [];

  constructor(options: TelemetryClientOptions) {
    this.appVersion = options.appVersion ?? "0.1.0";
    this.gpcDetected = detectGpcEnabled();
    this.sid = generateMemoryUuidV4();
    this.labOverride = Boolean(options.initialLabOverride);
    this.dryRun = Boolean(options.initialDryRun);
    this.enabled = this.gpcDetected
      ? false
      : (options.initialEnabled ?? true);
    this.arms = assignExperimentArms(this.sid);
    this.getContext = options.getContext;
    this.onChange = options.onChange;

    if (this.dryRun) {
      void this.seedReviewerDryRunPreview();
    }
  }

  private async seedReviewerDryRunPreview(): Promise<void> {
    const sampleBatch: TelemetryBatchPayload = {
      schema_v: 1,
      app_v: this.appVersion,
      exp_v: PHASE1_EXPERIMENT_VERSION,
      sid: this.sid,
      is_reset_sid: false,
      lab_override: true,
      exp_arms: { ...this.arms },
      ctx: this.getContext(),
      events: [
        {
          t_rel_ms: 0,
          type: "session_start",
          save_packs_bucket: "0",
          level_bucket: "1",
        },
        {
          t_rel_ms: 4120,
          type: "pack_open_complete",
          pack_id: "ow-core",
          pool_tier: "standard",
          batch_packs: 1,
          cards_drawn: 3,
          mode: "savor",
          tear_method: "drag",
          tear_ms: 380,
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
      ],
    };
    const { validateTelemetryBatch } = await loadTelemetryValidators();
    const validated = validateTelemetryBatch(sampleBatch);
    if (validated.ok) {
      for (const ev of validated.payload.events) {
        this.pushEventLog(ev, "dry_run");
      }
      this.pushBatchLog({
        id: `dry_${Date.now()}`,
        atMs: Date.now(),
        status: "dry_run",
        payload: validated.payload,
        byteLength: validated.byteLength,
      });
      this.onChange?.();
    }
  }

  start(): void {
    if (this.flushTimer !== null || typeof setInterval === "undefined") return;
    // Warm up the lazy Valibot validator after first paint so synchronous unload/sendBeacon can validate immediately
    setTimeout(() => {
      void loadTelemetryValidators();
    }, 1500);
    this.flushTimer = setInterval(() => {
      if (this.queue.length > 0) {
        void this.flush("periodic");
      }
    }, TELEMETRY_FLUSH_INTERVAL_MS);
  }

  stop(): void {
    if (this.flushTimer !== null) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  getSessionId(): string {
    return this.sid;
  }

  getArms(): ExperimentArms {
    return { ...this.arms };
  }

  setArms(nextArms: ExperimentArms): void {
    this.arms = { ...nextArms };
    this.labOverride = true;
    this.onChange?.();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isDryRun(): boolean {
    return this.dryRun;
  }

  isLabOverride(): boolean {
    return this.labOverride;
  }

  setLabOverride(): void {
    if (!this.labOverride) {
      this.labOverride = true;
      this.onChange?.();
    }
  }

  setEnabled(next: boolean): void {
    this.enabled = next;
    if (!next) {
      this.queue = [];
    }
    this.onChange?.();
  }

  getRelativeMs(): number {
    return Math.max(0, Math.min(86_400_000, Math.floor(Date.now() - this.startedAt)));
  }

  getQueuedCount(): number {
    return this.queue.length;
  }

  getEventLog(): readonly InspectorEventRecord[] {
    return this.eventLog;
  }

  getBatchLog(): readonly InspectorBatchRecord[] {
    return this.batchLog;
  }

  getLocalPsychInputs(): {
    packObservations: readonly PackObservation[];
    microLoopObservations: readonly MicroLoopObservation[];
    drawSamples: readonly DrawExpectationSample[];
  } {
    return {
      packObservations: this.packObservations,
      microLoopObservations: this.microLoopObservations,
      drawSamples: this.drawSamples,
    };
  }

  recordPackObservation(obs: PackObservation): void {
    this.packObservations.push(obs);
    if (this.packObservations.length > 500) {
      this.packObservations.shift();
    }
  }

  recordMicroLoopObservation(obs: MicroLoopObservation): void {
    this.microLoopObservations.push(obs);
    if (this.microLoopObservations.length > 500) {
      this.microLoopObservations.shift();
    }
  }

  recordDrawSamples(samples: readonly DrawExpectationSample[]): void {
    for (const s of samples) {
      this.drawSamples.push(s);
    }
    if (this.drawSamples.length > 2000) {
      this.drawSamples.splice(0, this.drawSamples.length - 2000);
    }
  }

  /** Reset pure in-memory session_id and re-bucket arms without touching storage. */
  resetSessionId(): ExperimentArms {
    this.queue = [];
    this.sid = generateMemoryUuidV4();
    this.isResetSid = true;
    this.startedAt = Date.now();
    this.arms = assignExperimentArms(this.sid);
    this.onChange?.();
    return { ...this.arms };
  }

  private pushEventLog(
    event: TelemetryEvent,
    status: InspectorEventRecord["status"],
  ): void {
    this.eventSeq += 1;
    this.eventLog.unshift({
      seq: this.eventSeq,
      atMs: Date.now(),
      event,
      status,
    });
    if (this.eventLog.length > 100) {
      this.eventLog.length = 100;
    }
  }

  private pushBatchLog(record: InspectorBatchRecord): void {
    this.batchLog.unshift(record);
    if (this.batchLog.length > 20) {
      this.batchLog.length = 20;
    }
  }

  emit(event: TelemetryEvent): void {
    if (!this.enabled) {
      return;
    }
    if (this.dryRun) {
      this.pushEventLog(event, "dry_run");
      this.queue.push(event);
      if (this.queue.length >= TELEMETRY_FLUSH_EVENT_THRESHOLD) {
        void this.flush("threshold");
      }
      this.onChange?.();
      return;
    }

    this.pushEventLog(event, "queued");
    this.queue.push(event);
    if (this.queue.length > 100) {
      this.queue.splice(0, this.queue.length - 100);
    }
    this.onChange?.();

    if (this.queue.length >= TELEMETRY_FLUSH_EVENT_THRESHOLD) {
      void this.flush("threshold");
    }
  }

  private buildBatch(events: TelemetryEvent[]): TelemetryBatchPayload {
    return {
      schema_v: 1,
      app_v: this.appVersion,
      exp_v: PHASE1_EXPERIMENT_VERSION,
      sid: this.sid,
      is_reset_sid: this.isResetSid,
      lab_override: this.labOverride,
      exp_arms: { ...this.arms },
      ctx: this.getContext(),
      events,
    };
  }

  async flush(reason: "periodic" | "threshold" | "unload" | "manual" = "manual"): Promise<void> {
    if (!this.enabled || this.queue.length === 0) return;

    const slice = this.queue.splice(0, MAX_TELEMETRY_BATCH_EVENTS);
    const batch = this.buildBatch(slice);

    // Synchronous unload/sendBeacon path when validator is already warmed (or direct serialized payload)
    if (reason === "unload" && !this.dryRun && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      try {
        let serialized: string;
        let byteLength: number;
        let payload = batch;
        if (validatorModCache) {
          const validated = validatorModCache.validateTelemetryBatch(batch);
          if (!validated.ok) return;
          serialized = validated.serialized;
          byteLength = validated.byteLength;
          payload = validated.payload;
        } else {
          serialized = JSON.stringify(batch);
          byteLength = utf8ByteLength(serialized);
        }
        const blob = new Blob([serialized], {
          type: "application/json",
        });
        const ok = navigator.sendBeacon("/api/v1/events", blob);
        this.pushBatchLog({
          id: `beacon_${Date.now()}`,
          atMs: Date.now(),
          status: ok ? "sent" : "dropped_offline",
          httpStatus: ok ? 202 : 0,
          payload,
          byteLength,
        });
        this.markRecentEvents(ok ? "sent" : "dropped", slice.length);
        this.onChange?.();
        return;
      } catch {
        // Fallback below
      }
    }

    const { validateTelemetryBatch } = await loadTelemetryValidators();
    const validated = validateTelemetryBatch(batch);
    if (!validated.ok) {
      return;
    }

    // Strict reviewer dry-run guard: ZERO network writes to D1!
    if (this.dryRun) {
      this.pushBatchLog({
        id: `dry_${Date.now()}`,
        atMs: Date.now(),
        status: "dry_run",
        payload: validated.payload,
        byteLength: validated.byteLength,
      });
      this.onChange?.();
      return;
    }

    // Unload / hidden -> same-origin sendBeacon (zero CORS preflight)
    if (reason === "unload" && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      try {
        const blob = new Blob([validated.serialized], {
          type: "application/json",
        });
        const ok = navigator.sendBeacon("/api/v1/events", blob);
        this.pushBatchLog({
          id: `beacon_${Date.now()}`,
          atMs: Date.now(),
          status: ok ? "sent" : "dropped_offline",
          httpStatus: ok ? 202 : 0,
          payload: validated.payload,
          byteLength: validated.byteLength,
        });
        this.markRecentEvents(ok ? "sent" : "dropped", slice.length);
        this.onChange?.();
        return;
      } catch {
        // Fallback below
      }
    }

    try {
      const res = await postJsonKeepalive("/api/v1/events", validated.serialized);
      const ok = res.ok;
      this.pushBatchLog({
        id: `batch_${Date.now()}`,
        atMs: Date.now(),
        status: ok ? "sent" : "dropped_offline",
        httpStatus: res.status,
        payload: validated.payload,
        byteLength: validated.byteLength,
      });
      this.markRecentEvents(ok ? "sent" : "dropped", slice.length);
    } catch {
      this.pushBatchLog({
        id: `batch_${Date.now()}`,
        atMs: Date.now(),
        status: "dropped_offline",
        httpStatus: 0,
        payload: validated.payload,
        byteLength: validated.byteLength,
      });
      this.markRecentEvents("dropped", slice.length);
    }
    this.onChange?.();
  }

  /**
   * Explicit manual self-test button for reviewer dry-run mode:
   * sends ONE real lab_override=true verification batch to /api/v1/events so
   * reviewers can verify live network & HTTP 202 response on demand.
   */
  async sendManualSelfTest(): Promise<{ ok: boolean; status: number }> {
    const batch = this.buildBatch([
      {
        t_rel_ms: this.getRelativeMs(),
        type: "modal_inspect",
        modal: "privacy_inspector",
        session_packs_so_far: this.packObservations.length,
      },
    ]);
    batch.lab_override = true;
    const { validateTelemetryBatch } = await loadTelemetryValidators();
    const validated = validateTelemetryBatch(batch);
    if (!validated.ok) return { ok: false, status: 400 };

    try {
      const res = await postJsonKeepalive("/api/v1/events", validated.serialized);
      this.pushEventLog(validated.payload.events[0]!, res.ok ? "sent" : "dropped");
      this.pushBatchLog({
        id: `selftest_${Date.now()}`,
        atMs: Date.now(),
        status: res.ok ? "self_test_ok" : "self_test_err",
        httpStatus: res.status,
        payload: validated.payload,
        byteLength: validated.byteLength,
      });
      this.onChange?.();
      return { ok: res.ok, status: res.status };
    } catch {
      this.pushBatchLog({
        id: `selftest_${Date.now()}`,
        atMs: Date.now(),
        status: "self_test_err",
        httpStatus: 0,
        payload: validated.payload,
        byteLength: validated.byteLength,
      });
      this.onChange?.();
      return { ok: false, status: 0 };
    }
  }

  async submitSurvey(params: {
    promptId: SurveyPayload["prompt_id"];
    score: SurveyPayload["score"];
    packsAtSubmit: number;
    stopReasonCode?: SurveyPayload["stop_reason_code"];
  }): Promise<{ ok: boolean; dryRun: boolean }> {
    const raw: SurveyPayload = {
      schema_v: 1,
      sid: this.sid,
      exp_v: PHASE1_EXPERIMENT_VERSION,
      exp_arms: { ...this.arms },
      lab_override: this.labOverride,
      packs_at_submit: params.packsAtSubmit,
      prompt_id: params.promptId,
      score: params.score,
      ...(params.stopReasonCode ? { stop_reason_code: params.stopReasonCode } : {}),
    };
    const { validateSurveyPayload } = await loadTelemetryValidators();
    const validated = validateSurveyPayload(raw);
    if (!validated.ok) return { ok: false, dryRun: this.dryRun };

    if (!this.enabled || this.dryRun) {
      return { ok: true, dryRun: true };
    }
    try {
      const res = await postJsonKeepalive("/api/v1/feedback", validated.serialized);
      return { ok: res.ok, dryRun: false };
    } catch {
      return { ok: false, dryRun: false };
    }
  }

  exportSessionJson(): string {
    return JSON.stringify(
      {
        exported_at_utc_date: new Date().toISOString().slice(0, 10),
        sid: this.sid,
        dry_run: this.dryRun,
        lab_override: this.labOverride,
        exp_arms: this.arms,
        batches: this.batchLog,
        recent_events: this.eventLog,
      },
      null,
      2,
    );
  }

  private markRecentEvents(
    status: "sent" | "dropped",
    count: number,
  ): void {
    let remaining = count;
    for (const item of this.eventLog) {
      if (remaining <= 0) break;
      if (item.status === "queued") {
        item.status = status;
        remaining -= 1;
      }
    }
  }
}
