import type { Rarity } from "@ow-pro-cards/core";
import type { SafeAudioEngine } from "./audio-core.js";

export type VoicePriority = 1 | 2 | 3 | 4;

export interface VoiceHandle {
  priority: VoicePriority;
  startedAt: number;
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  packOwned: boolean;
  ended: boolean;
  cleanup: () => void;
  abort: (fadeSec?: number) => void;
}

/**
 * Lightweight entry-chunk lifecycle controller & gesture math (<1 KB br).
 * Full Web Audio DSP (audio-core.ts, audio-reveal.ts, audio-meta.ts) loads dynamically
 * on first user gesture (when browser autoplay policy allows AudioContext unlock anyway),
 * keeping first-screen blocking JS comfortably under the 65 KB br architecture ceiling.
 */
export class EffectController {
  private ac = new AbortController();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private rafIds = new Set<number>();
  private voices = new Set<VoiceHandle>();

  get signal(): AbortSignal {
    return this.ac.signal;
  }

  get aborted(): boolean {
    return this.ac.signal.aborted;
  }

  get activeVoiceCount(): number {
    return this.voices.size;
  }

  schedule(fn: () => void, ms: number): ReturnType<typeof setTimeout> | null {
    if (this.ac.signal.aborted) return null;
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (!this.ac.signal.aborted) fn();
    }, Math.max(0, ms));
    this.timers.add(id);
    return id;
  }

  requestFrame(fn: FrameRequestCallback): number | null {
    if (this.ac.signal.aborted || typeof requestAnimationFrame === "undefined") {
      return null;
    }
    const id = requestAnimationFrame((ts) => {
      this.rafIds.delete(id);
      if (!this.ac.signal.aborted) fn(ts);
    });
    this.rafIds.add(id);
    return id;
  }

  trackVoice(handle: VoiceHandle): void {
    if (this.ac.signal.aborted) {
      handle.abort(0.01);
      return;
    }
    this.voices.add(handle);
    const origCleanup = handle.cleanup;
    handle.cleanup = () => {
      this.voices.delete(handle);
      origCleanup();
    };
  }

  dispose(): void {
    if (!this.ac.signal.aborted) this.ac.abort();
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    if (typeof cancelAnimationFrame !== "undefined") {
      for (const r of this.rafIds) cancelAnimationFrame(r);
    }
    this.rafIds.clear();
    for (const v of Array.from(this.voices)) {
      v.abort(0.01);
    }
    this.voices.clear();
  }

  reset(): void {
    this.dispose();
    this.ac = new AbortController();
  }
}

/** Piecewise visual tear progress p_vis(u) shared with Direction 2 §3.6 (1) (C0 continuous). */
export function computeVisualTearProgress(uRaw: number): number {
  const u = Math.min(1, Math.max(0, Number.isFinite(uRaw) ? uRaw : 0));
  if (u < 0.15) return 0.92 * u;
  if (u < 0.3) {
    const d = u - 0.15;
    return 0.138 + 0.8 * d - d * d;
  }
  return Math.min(1, 0.2355 + 1.42 * (u - 0.3));
}

/**
 * Zero-overhead lazy facade for SafeAudioEngine v2.
 * Mirrors preferences synchronously and dynamically loads ./audio-core.js on first user gesture.
 */
export class LazyAudioFacade {
  private engine: SafeAudioEngine | null = null;
  private loading: Promise<SafeAudioEngine | null> | null = null;
  private muted = false;
  private volume = 0.8;
  private reducedMotion = false;
  private smartSuspenseProtect = true;

  get isFatigueSofteningActive(): boolean {
    return this.engine?.isFatigueSofteningActive ?? false;
  }

  async ensureEngine(): Promise<SafeAudioEngine | null> {
    if (this.engine) return this.engine;
    if (!this.loading) {
      this.loading = import("./audio-core.js")
        .then((mod) => {
          const eng = new mod.SafeAudioEngine();
          eng.setMuted(this.muted);
          eng.setVolume(this.volume);
          eng.setReducedMotion(this.reducedMotion);
          eng.setSmartSuspenseProtect(this.smartSuspenseProtect);
          this.engine = eng;
          return eng;
        })
        .catch(() => null);
    }
    return this.loading;
  }

  private withEngine(fn: (eng: SafeAudioEngine) => void): void {
    if (this.engine) {
      fn(this.engine);
    } else {
      void this.ensureEngine().then((eng) => {
        if (eng) fn(eng);
      });
    }
  }

  unlock(): void {
    this.withEngine((e) => e.unlock());
  }

  setMuted(muted: boolean, userInitiated = false): void {
    this.muted = Boolean(muted);
    if (this.engine) {
      this.engine.setMuted(this.muted, userInitiated);
    } else if (userInitiated && !this.muted) {
      this.withEngine((e) => e.setMuted(this.muted, true));
    }
  }

  setVolume(vol: number, userInitiated = false): void {
    this.volume = Math.round(Math.min(1, Math.max(0, vol)) * 100) / 100;
    if (this.engine) {
      this.engine.setVolume(this.volume, userInitiated);
    } else if (userInitiated) {
      this.withEngine((e) => e.setVolume(this.volume, true));
    }
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = Boolean(reduced);
    this.engine?.setReducedMotion(this.reducedMotion);
  }

  setSmartSuspenseProtect(enabled: boolean): void {
    this.smartSuspenseProtect = Boolean(enabled);
    this.engine?.setSmartSuspenseProtect(this.smartSuspenseProtect);
  }

  disposeEngine(): void {
    this.engine?.disposeEngine();
    this.engine = null;
  }

  playUiTick(): void {
    this.withEngine((e) => e.playUiTick());
  }

  playFoilTouch(effects?: EffectController): void {
    this.withEngine((e) => e.playFoilTouch(effects));
  }

  playTearFriction(u: number, v = 0.25, effects?: EffectController): void {
    this.engine?.playTearFriction(u, v, effects);
  }

  stopTearTension(): void {
    this.engine?.stopTearTension();
  }

  playTearRebound(progress: number, effects?: EffectController): void {
    this.withEngine((e) => e.playTearRebound(progress, effects));
  }

  playTearSnap(effects?: EffectController): void {
    this.withEngine((e) => e.playTearSnap(effects));
  }

  playQuickTear(effects?: EffectController): void {
    this.withEngine((e) => e.playQuickTear(effects));
  }

  playDuplicateLedger(mode: "batch" | "single" = "batch", effects?: EffectController): void {
    this.withEngine((e) => e.playDuplicateLedger(mode, effects));
  }

  playAnticipationRiser(
    tierHint: "low" | "sr" | "ssr" | "ur",
    durationMs: number,
    silenceMs: number,
    effects?: EffectController,
  ): void {
    this.withEngine((e) => e.playAnticipationRiser(tierHint, durationMs, silenceMs, effects));
  }

  playCardFlip(rarity: Rarity, isNew: boolean, effects?: EffectController): void {
    this.withEngine((e) => e.playCardFlip(rarity, isNew, effects));
  }

  playSignatureChord(
    rarity: Rarity,
    isNew: boolean,
    startAt?: number,
    effects?: EffectController,
    compact = false,
  ): void {
    this.withEngine((e) => e.playSignatureChord(rarity, isNew, startAt, effects, compact));
  }

  playBatchArchiveStack(effects?: EffectController): void {
    this.withEngine((e) => e.playBatchArchiveStack(effects));
  }

  recordPackOpenForFatigue(batchPacks: number, nowMs?: number): void {
    this.withEngine((e) => e.recordPackOpenForFatigue(batchPacks, nowMs));
  }

  recordRapidSkipForFatigue(nowMs?: number): void {
    this.withEngine((e) => e.recordRapidSkipForFatigue(nowMs));
  }
}
