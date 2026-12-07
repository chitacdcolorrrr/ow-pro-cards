import * as v from "valibot";
import {
  MICRO_LOOP_TYPES,
  POOL_TIERS,
  RARITIES,
  STOP_REASON_CODES,
  SURVEY_PROMPT_IDS,
  type LevelBucket,
  type SavePacksBucket,
  type SurveyPayload,
  type TelemetryBatchPayload,
} from "./types.js";

export const MAX_TELEMETRY_BATCH_EVENTS = 30;
export const MAX_TELEMETRY_BATCH_BYTES = 24 * 1024; // 24 KB hard cap
export const TELEMETRY_FLUSH_EVENT_THRESHOLD = 15;
export const TELEMETRY_FLUSH_INTERVAL_MS = 15_000;

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_SHORT_TOKEN_REGEX = /^[a-zA-Z0-9._-]{1,40}$/;

const UuidV4Schema = v.pipe(v.string(), v.regex(UUID_V4_REGEX));
const SafeTokenSchema = v.pipe(v.string(), v.regex(SAFE_SHORT_TOKEN_REGEX));
const RelMsSchema = v.pipe(
  v.number(),
  v.finite(),
  v.integer(),
  v.minValue(0),
  v.maxValue(86_400_000),
);
const NonNegIntSchema = v.pipe(
  v.number(),
  v.finite(),
  v.integer(),
  v.minValue(0),
  v.maxValue(10_000_000),
);

/** Pure ES2022 UTF-8 byte length calculation (zero TextEncoder/Buffer dependency). */
export function utf8ByteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

export function bucketSavePacks(totalPacksOpened: number): SavePacksBucket {
  if (totalPacksOpened <= 0) return "0";
  if (totalPacksOpened <= 10) return "1-10";
  if (totalPacksOpened <= 50) return "11-50";
  if (totalPacksOpened <= 200) return "51-200";
  return "200+";
}

export function bucketLevel(level: number): LevelBucket {
  if (level <= 1) return "1";
  if (level <= 4) return "2-4";
  if (level <= 9) return "5-9";
  if (level <= 19) return "10-19";
  return "20+";
}

// ============================================================================
// Valibot Strict Schemas (Anti-PII: rejects any non-whitelisted keys)
// ============================================================================

const ExpArmsStrictSchema = v.strictObject({
  layer_sensory: SafeTokenSchema,
  layer_framing: SafeTokenSchema,
  layer_loop: SafeTokenSchema,
});

const ExpArmsStripSchema = v.object({
  layer_sensory: SafeTokenSchema,
  layer_framing: SafeTokenSchema,
  layer_loop: SafeTokenSchema,
});

const TelemetryContextStrictSchema = v.strictObject({
  vp: v.picklist(["mobile", "tablet", "desktop"]),
  input: v.picklist(["touch", "mouse", "hybrid"]),
  lang: v.picklist(["zh", "en", "other"]),
  audio: v.boolean(),
  fast: v.boolean(),
  reduced_motion: v.boolean(),
  returning_local: v.boolean(),
});

const TelemetryContextStripSchema = v.object({
  vp: v.picklist(["mobile", "tablet", "desktop"]),
  input: v.picklist(["touch", "mouse", "hybrid"]),
  lang: v.picklist(["zh", "en", "other"]),
  audio: v.boolean(),
  fast: v.boolean(),
  reduced_motion: v.boolean(),
  returning_local: v.boolean(),
});

const SESSION_START_ENTRIES = {
  t_rel_ms: RelMsSchema,
  type: v.literal("session_start"),
  save_packs_bucket: v.picklist(["0", "1-10", "11-50", "51-200", "200+"]),
  level_bucket: v.picklist(["1", "2-4", "5-9", "10-19", "20+"]),
} as const;

const PACK_OPEN_COMPLETE_ENTRIES = {
  t_rel_ms: RelMsSchema,
  type: v.literal("pack_open_complete"),
  pack_id: SafeTokenSchema,
  pool_tier: v.picklist(POOL_TIERS),
  batch_packs: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(1),
    v.maxValue(10),
  ),
  cards_drawn: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(1),
    v.maxValue(30),
  ),
  mode: v.picklist(["savor", "fast"]),
  tear_method: v.picklist(["drag", "tap", "key", "fast"]),
  tear_ms: NonNegIntSchema,
  anticipation_ms: NonNegIntSchema,
  inter_pull_ms: v.nullable(NonNegIntSchema),
  max_rarity: v.picklist(RARITIES),
  new_n: v.pipe(v.number(), v.finite(), v.integer(), v.minValue(0), v.maxValue(30)),
  dup_n: v.pipe(v.number(), v.finite(), v.integer(), v.minValue(0), v.maxValue(30)),
  ssr_pity_before: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(0),
    v.maxValue(50),
  ),
  ur_pity_before: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(0),
    v.maxValue(150),
  ),
  skipped: v.boolean(),
  packs_remaining_after: NonNegIntSchema,
} as const;

const REVEAL_INTERACTION_ENTRIES = {
  t_rel_ms: RelMsSchema,
  type: v.literal("reveal_interaction"),
  action: v.picklist([
    "flip_manual",
    "skip_all",
    "summary_continue",
    "summary_exit",
  ]),
  cards_seen_before_skip: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(0),
    v.maxValue(30),
  ),
  batch_duration_ms: NonNegIntSchema,
} as const;

const ZERO_PACK_REACHED_ENTRIES = {
  t_rel_ms: RelMsSchema,
  type: v.literal("zero_pack_reached"),
  session_packs_so_far: NonNegIntSchema,
  dust_balance: NonNegIntSchema,
  ult_charge: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(0),
    v.maxValue(100),
  ),
  market_stacks: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(0),
    v.maxValue(6),
  ),
  blitz_available: v.boolean(),
} as const;

const MICRO_LOOP_ACTION_ENTRIES = {
  t_rel_ms: RelMsSchema,
  type: v.literal("micro_loop_action"),
  loop_type: v.picklist(MICRO_LOOP_TYPES),
  duration_ms: NonNegIntSchema,
  outcome_score: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(0),
    v.maxValue(100),
  ),
  packs_earned: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(0),
    v.maxValue(20),
  ),
} as const;

const PACING_CONTROL_TOGGLE_ENTRIES = {
  t_rel_ms: RelMsSchema,
  type: v.literal("pacing_control_toggle"),
  control: v.picklist(["audio_mute", "turbo_mode"]),
  new_state: v.boolean(),
  session_packs_so_far: NonNegIntSchema,
} as const;

const MODAL_INSPECT_ENTRIES = {
  t_rel_ms: RelMsSchema,
  type: v.literal("modal_inspect"),
  modal: v.picklist([
    "rates",
    "privacy_inspector",
    "psych_debrief",
    "lab_override",
    "debrief_export",
  ]),
  session_packs_so_far: NonNegIntSchema,
} as const;

const SESSION_CHECKPOINT_ENTRIES = {
  t_rel_ms: RelMsSchema,
  type: v.literal("session_checkpoint"),
  active_duration_sec: NonNegIntSchema,
  total_packs_opened: NonNegIntSchema,
  total_blitz_played: NonNegIntSchema,
  end_trigger: v.picklist(["zero_pack", "post_pity", "post_ur", "normal"]),
  final_ssr_pity: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(0),
    v.maxValue(50),
  ),
  final_ur_pity: v.pipe(
    v.number(),
    v.finite(),
    v.integer(),
    v.minValue(0),
    v.maxValue(150),
  ),
  reason: v.picklist(["periodic", "hidden", "unload"]),
} as const;

export const TelemetryEventStrictSchema = v.variant("type", [
  v.strictObject(SESSION_START_ENTRIES),
  v.strictObject(PACK_OPEN_COMPLETE_ENTRIES),
  v.strictObject(REVEAL_INTERACTION_ENTRIES),
  v.strictObject(ZERO_PACK_REACHED_ENTRIES),
  v.strictObject(MICRO_LOOP_ACTION_ENTRIES),
  v.strictObject(PACING_CONTROL_TOGGLE_ENTRIES),
  v.strictObject(MODAL_INSPECT_ENTRIES),
  v.strictObject(SESSION_CHECKPOINT_ENTRIES),
]);

export const TelemetryEventStripSchema = v.variant("type", [
  v.object(SESSION_START_ENTRIES),
  v.object(PACK_OPEN_COMPLETE_ENTRIES),
  v.object(REVEAL_INTERACTION_ENTRIES),
  v.object(ZERO_PACK_REACHED_ENTRIES),
  v.object(MICRO_LOOP_ACTION_ENTRIES),
  v.object(PACING_CONTROL_TOGGLE_ENTRIES),
  v.object(MODAL_INSPECT_ENTRIES),
  v.object(SESSION_CHECKPOINT_ENTRIES),
]);

export const TelemetryBatchStrictSchema = v.strictObject({
  schema_v: v.literal(1),
  app_v: SafeTokenSchema,
  exp_v: SafeTokenSchema,
  sid: UuidV4Schema,
  is_reset_sid: v.boolean(),
  lab_override: v.boolean(),
  exp_arms: ExpArmsStrictSchema,
  ctx: TelemetryContextStrictSchema,
  events: v.pipe(
    v.array(TelemetryEventStrictSchema),
    v.minLength(1),
    v.maxLength(MAX_TELEMETRY_BATCH_EVENTS),
  ),
});

export const TelemetryBatchStripSchema = v.object({
  schema_v: v.literal(1),
  app_v: SafeTokenSchema,
  exp_v: SafeTokenSchema,
  sid: UuidV4Schema,
  is_reset_sid: v.boolean(),
  lab_override: v.boolean(),
  exp_arms: ExpArmsStripSchema,
  ctx: TelemetryContextStripSchema,
  events: v.pipe(
    v.array(TelemetryEventStripSchema),
    v.minLength(1),
    v.maxLength(MAX_TELEMETRY_BATCH_EVENTS),
  ),
});

export const SurveyPayloadStrictSchema = v.strictObject({
  schema_v: v.literal(1),
  sid: UuidV4Schema,
  exp_v: SafeTokenSchema,
  exp_arms: ExpArmsStrictSchema,
  lab_override: v.boolean(),
  packs_at_submit: NonNegIntSchema,
  prompt_id: v.picklist(SURVEY_PROMPT_IDS),
  score: v.picklist([1, 2, 3, 4, 5]),
  stop_reason_code: v.optional(v.nullable(v.picklist(STOP_REASON_CODES))),
});

export const SurveyPayloadStripSchema = v.object({
  schema_v: v.literal(1),
  sid: UuidV4Schema,
  exp_v: SafeTokenSchema,
  exp_arms: ExpArmsStripSchema,
  lab_override: v.boolean(),
  packs_at_submit: NonNegIntSchema,
  prompt_id: v.picklist(SURVEY_PROMPT_IDS),
  score: v.picklist([1, 2, 3, 4, 5]),
  stop_reason_code: v.optional(v.nullable(v.picklist(STOP_REASON_CODES))),
});

export type TelemetryValidationResult<T> =
  | { ok: true; payload: T; serialized: string; byteLength: number }
  | {
      ok: false;
      errorCode: "SCHEMA_INVALID" | "PAYLOAD_TOO_LARGE";
      message: string;
    };

/**
 * Strictly validate a TelemetryBatchPayload (rejects ANY unlisted/PII key, >30 events, or >24 KB).
 * Use on Edge Worker `/api/v1/events` and client pre-flight checks.
 */
export function validateTelemetryBatch(
  input: unknown,
  options: { stripUnknown?: boolean } = {},
): TelemetryValidationResult<TelemetryBatchPayload> {
  const schema = options.stripUnknown
    ? TelemetryBatchStripSchema
    : TelemetryBatchStrictSchema;
  const parsed = v.safeParse(schema, input);
  if (!parsed.success) {
    return {
      ok: false,
      errorCode: "SCHEMA_INVALID",
      message: parsed.issues[0]?.message ?? "Invalid telemetry batch payload",
    };
  }

  const payload = parsed.output as TelemetryBatchPayload;
  const serialized = JSON.stringify(payload);
  const byteLength = utf8ByteLength(serialized);
  if (byteLength > MAX_TELEMETRY_BATCH_BYTES) {
    return {
      ok: false,
      errorCode: "PAYLOAD_TOO_LARGE",
      message: `Telemetry batch size ${byteLength} bytes exceeds ${MAX_TELEMETRY_BATCH_BYTES} byte limit`,
    };
  }

  return { ok: true, payload, serialized, byteLength };
}

/**
 * Strictly validate a micro-survey submission (`POST /api/v1/feedback`).
 * Rejects unknown or free-text PII keys by default (or strips when stripUnknown: true).
 */
export function validateSurveyPayload(
  input: unknown,
  options: { stripUnknown?: boolean } = {},
): TelemetryValidationResult<SurveyPayload> {
  const schema = options.stripUnknown
    ? SurveyPayloadStripSchema
    : SurveyPayloadStrictSchema;
  const parsed = v.safeParse(schema, input);
  if (!parsed.success) {
    return {
      ok: false,
      errorCode: "SCHEMA_INVALID",
      message: parsed.issues[0]?.message ?? "Invalid survey payload",
    };
  }

  const payload = parsed.output as SurveyPayload;
  const serialized = JSON.stringify(payload);
  const byteLength = utf8ByteLength(serialized);
  if (byteLength > MAX_TELEMETRY_BATCH_BYTES) {
    return {
      ok: false,
      errorCode: "PAYLOAD_TOO_LARGE",
      message: `Survey payload size ${byteLength} bytes exceeds limit`,
    };
  }

  return { ok: true, payload, serialized, byteLength };
}
