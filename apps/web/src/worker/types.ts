export interface RateLimitOutcome {
  success: boolean;
}

export interface RateLimitBinding {
  limit(options: { key: string }): Promise<RateLimitOutcome>;
}

export interface WorkerEnv {
  ASSETS: Fetcher;
  TELEMETRY_DB: D1Database;
  EVENT_RL_SESSION: RateLimitBinding;
  FEEDBACK_RL_SESSION: RateLimitBinding;
  GLOBAL_EVENTS_RL: RateLimitBinding;
}
