import type { Rarity } from "@ow-pro-cards/core";
import {
  EffectController,
  computeVisualTearProgress,
  type VoiceHandle,
  type VoicePriority,
} from "./audio-facade.js";

export type AudioBusId = "foil" | "ui" | "riser" | "impactTier12" | "impactClimax";
export {
  EffectController,
  computeVisualTearProgress,
  type VoiceHandle,
  type VoicePriority,
};

/** Deterministic mulberry32 PRNG (shared for noise pool & dual-band IR reproducibility). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hard minimum attack time (3.0 ms) across the entire engine to prevent click/ear-piercing transients. */
export const MIN_ATTACK_SEC = 0.003;
export const MAX_VOICES = 16;

/** Non-zero floor for exponentialRampToValueAtTime (never pass 0!). */
const EXP_FLOOR = 0.0001;
const clampPos = (v: number): number =>
  Number.isFinite(v) ? Math.max(EXP_FLOOR, v) : EXP_FLOOR;

/** Cross-browser cancelAndHoldAtTime polyfill (safe on Firefox & mocks). */
export function cancelAndHoldSafe(param: AudioParam, now: number): void {
  try {
    const p = param as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
    if (typeof p.cancelAndHoldAtTime === "function") {
      p.cancelAndHoldAtTime(now);
      return;
    }
  } catch {
    // Fallback below
  }
  try {
    const cur = Number.isFinite(param.value) ? param.value : EXP_FLOOR;
    param.cancelScheduledValues(now);
    param.setValueAtTime(Math.max(EXP_FLOOR, cur), now);
  } catch {
    // Ignore on read-only/closed context
  }
}

export interface ToneParams {
  bus: AudioBusId;
  wave?: OscillatorType;
  periodicWave?: PeriodicWave;
  freqStart: number;
  freqEnd?: number;
  freqDurSec?: number;
  gainPeak: number;
  attackSec: number;
  decaySec: number;
  startAt?: number;
  filterType?: BiquadFilterType;
  filterFreqStart?: number;
  filterFreqEnd?: number;
  filterQ?: number;
  pan?: number;
  priority?: VoicePriority;
  effects?: EffectController;
  detuneCents?: number;
}

export interface NoiseParams {
  bus: AudioBusId;
  color: "white" | "pink" | "brown";
  gainPeak: number;
  attackSec: number;
  decaySec: number;
  startAt?: number;
  durationSec?: number;
  offsetSec?: number;
  hpFreq?: number;
  lpFreq?: number;
  bpFreqStart?: number;
  bpFreqEnd?: number;
  bpQ?: number;
  peakFreq?: number;
  peakGainDb?: number;
  peakQ?: number;
  pan?: number;
  priority?: VoicePriority;
  effects?: EffectController;
}

export interface ChordNoteSpec {
  freq: number;
  wave: OscillatorType;
  gain: number;
  staggerSec: number;
  attackSec: number;
  decaySec: number;
  lpStart?: number;
  lpPeak?: number;
  lpPeakAt?: number;
  lpEnd?: number;
  pan?: number;
}

export interface EngineOptions {
  /** Optional externally constructed AudioContext / OfflineAudioContext / mock for deterministic CI testing. */
  contextFactory?: () => BaseAudioContext | null;
  /** Build Convolver IR synchronously (set true for OfflineAudioContext PCM tests). */
  syncIrInit?: boolean;
  /** Disable window listeners in headless unit tests. */
  attachLifecycleListeners?: boolean;
}

/**
 * SafeAudioEngine v2 (Direction 3 LOCKED v1.0):
 * - 100% pure native Web Audio nodes (0 AudioWorklet, 0 ScriptProcessorNode, 0 external files, hard CSP compliant)
 * - 4 sub-buses + parallel dual-band damped stereo reverb + post-convolver ReverbReturnDuck
 * - Master chain: 30Hz HPF -> DynamicsCompressor (-12dB/3.5:1) -> 1025-pt C1 WaveShaper (-1.00 dBFS) -> MasterGain (v^1.8)
 * - Compile-time zero PityState surface (Exp 2 A_opaque zero-leak firewall)
 */
export class SafeAudioEngine {
  private ctx: BaseAudioContext | null = null;
  private masterSum: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private fatigueFilter: BiquadFilterNode | null = null;
  private foilUiTrim: GainNode | null = null;
  private foilBus: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private riserBus: GainNode | null = null;
  private impactTier12Bus: GainNode | null = null;
  private impactClimaxBus: GainNode | null = null;
  private reverbSendBus: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbReturnDuck: GainNode | null = null;
  private climaxBypassConnected = true;

  private whiteBuf: AudioBuffer | null = null;
  private pinkBuf: AudioBuffer | null = null;
  private brownBuf: AudioBuffer | null = null;
  private heartbeatWave: PeriodicWave | null = null;
  private irReady = false;

  private muted = false;
  private volume = 0.8;
  private smartSuspenseProtect = true;
  private reducedMotion = false;
  private fatigueSofteningActive = false;

  private activeVoices = new Set<VoiceHandle>();
  private lastBinByChannel = new Map<string, number>();
  private jitterRng = mulberry32(20261207);

  // Throttling & fatigue window state (shared with Dir2 via getter)
  private lastFrictionAt = -Infinity;
  private lastLedgerAt = -Infinity;
  private lastUiAt = -Infinity;
  private lastFlipAt = -Infinity;
  private packOpenHistory: Array<{ ts: number; packs: number }> = [];
  private rapidSkipHistory: number[] = [];
  private lastActivityAt = 0;
  private noiseCursor = 0;

  // Seg-2 continuous tear tension voice
  private tensionSrc: AudioBufferSourceNode | null = null;
  private tensionFilter: BiquadFilterNode | null = null;
  private tensionGain: GainNode | null = null;

  private opts: EngineOptions;
  private visibilityListener: (() => void) | null = null;
  private audioSessionUpgraded = false;
  private isIosLike = false;

  constructor(opts: EngineOptions = {}) {
    this.opts = opts;
    if (typeof navigator !== "undefined") {
      this.isIosLike = /iPad|iPhone|iPod/.test(navigator.userAgent ?? "");
    }
  }

  get isFatigueSofteningActive(): boolean {
    return this.fatigueSofteningActive;
  }

  get activeVoiceCount(): number {
    return this.activeVoices.size;
  }

  get isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  get isSmartSuspenseProtected(): boolean {
    return this.smartSuspenseProtect;
  }

  isMuted(): boolean {
    return this.muted;
  }

  getVolume(): number {
    return this.volume;
  }

  /** Power-law master gain v^1.8 (v=0.80 -> -3.49 dB, 0 clicks). Never reported to telemetry. */
  private computeMasterGainValue(): number {
    if (this.muted || this.volume <= 0) return EXP_FLOOR;
    return Math.max(EXP_FLOOR, Math.pow(Math.min(1, this.volume), 1.8));
  }

  private upgradeIosAudioSessionIfNeeded(): void {
    if (this.audioSessionUpgraded || typeof navigator === "undefined") return;
    try {
      const nav = navigator as Navigator & {
        audioSession?: { type?: string };
      };
      if (nav.audioSession && "type" in nav.audioSession) {
        nav.audioSession.type = "playback";
        this.audioSessionUpgraded = true;
      }
    } catch {
      // Polite no-op on unsupported browsers
    }
  }

  setMuted(muted: boolean, userInitiated = false): void {
    this.muted = Boolean(muted);
    if (!this.muted && userInitiated) {
      this.upgradeIosAudioSessionIfNeeded();
    }
    try {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime;
      const target = this.computeMasterGainValue();
      this.masterGain.gain.setTargetAtTime(target, now, 0.02);
      const rtCtx = this.ctx as AudioContext;
      const isOffline =
        typeof OfflineAudioContext !== "undefined" &&
        this.ctx instanceof OfflineAudioContext;
      if (this.muted && !isOffline && typeof rtCtx.suspend === "function") {
        setTimeout(() => {
          if (this.muted && this.ctx && (this.ctx as AudioContext).state === "running") {
            void (this.ctx as AudioContext).suspend().catch(() => {});
          }
        }, 28);
      } else if (!this.muted && !isOffline && typeof rtCtx.resume === "function") {
        void rtCtx.resume().catch(() => {});
      }
    } catch {
      // Safe silent fallback
    }
  }

  setVolume(vol: number, userInitiated = false): void {
    const safe = Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.8;
    this.volume = Math.round(safe * 100) / 100;
    if (this.volume > 0 && !this.muted && userInitiated) {
      this.upgradeIosAudioSessionIfNeeded();
    }
    try {
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(
          this.computeMasterGainValue(),
          this.ctx.currentTime,
          0.02,
        );
      }
    } catch {
      // Safe silent fallback
    }
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = Boolean(reduced);
  }

  setSmartSuspenseProtect(enabled: boolean): void {
    this.smartSuspenseProtect = Boolean(enabled);
    this.updateClimaxRouting();
  }

  private updateClimaxRouting(): void {
    try {
      if (!this.impactClimaxBus || !this.masterSum || !this.fatigueFilter) return;
      if (this.smartSuspenseProtect && !this.climaxBypassConnected) {
        try {
          this.impactClimaxBus.disconnect(this.fatigueFilter);
        } catch {
          // ignore
        }
        this.impactClimaxBus.connect(this.masterSum);
        this.climaxBypassConnected = true;
      } else if (!this.smartSuspenseProtect && this.climaxBypassConnected) {
        try {
          this.impactClimaxBus.disconnect(this.masterSum);
        } catch {
          // ignore
        }
        this.impactClimaxBus.connect(this.fatigueFilter);
        this.climaxBypassConnected = false;
      }
    } catch {
      // Safe no-op
    }
  }

  /** Expose AudioContext safely for companion lazy audio modules (audio-reveal / audio-meta). */
  getContext(): BaseAudioContext | null {
    return this.ensureContext();
  }

  /** Unlock audio graph on first user gesture (noise pool sync <0.5ms; IR deferred 1 microtask). */
  unlock(): void {
    this.ensureContext();
  }

  /** Build odd 1025-point C1 soft clipper: |x|<=0.75 linear, asymptotic ceiling 0.89125 (-1.00 dBFS). */
  private buildSoftClipCurve(): Float32Array<ArrayBuffer> {
    const n = 1025;
    const curve = new Float32Array(new ArrayBuffer(n * 4));
    const knee = 0.75;
    const headroom = 0.89125 - knee; // 0.14125
    for (let i = 0; i < n; i++) {
      const x = (i - 512) / 512; // i=512 -> exact 0.0 (zero DC offset)
      const ax = Math.abs(x);
      if (ax <= knee) {
        curve[i] = x;
      } else {
        const y = knee + headroom * Math.tanh((ax - knee) / headroom);
        curve[i] = x >= 0 ? y : -y;
      }
    }
    return curve;
  }

  /** Sample-rate-independent dual-band complementary crossover stereo IR (Dir3 §3.4 (3)). */
  private buildDualBandIr(ctx: BaseAudioContext): AudioBuffer {
    const fs = ctx.sampleRate || 48000;
    const len = Math.max(1, Math.floor(1.2 * fs));
    const preSamples = Math.floor(0.012 * fs);
    const alpha = 1 - Math.exp((-2 * Math.PI * 2800) / fs);
    const kLow = Math.log(1000) / 1.15; // 6.00674 s^-1
    const kHigh = Math.log(1000) / 0.55; // 12.5596 s^-1
    const ir = ctx.createBuffer(2, len, fs);
    const prng = mulberry32(0x517cc1b7);

    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let yLow = 0;
      let energy = 0;
      for (let i = 0; i < len; i++) {
        if (i < preSamples) {
          data[i] = 0;
          continue;
        }
        const tPrime = (i - preSamples) / fs;
        const nSample = prng() * 2 - 1;
        yLow = alpha * nSample + (1 - alpha) * yLow;
        const yHigh = nSample - yLow;
        const softAttack = 1 - Math.exp(-tPrime / 0.006);
        const h =
          (yLow * Math.exp(-kLow * tPrime) + yHigh * Math.exp(-kHigh * tPrime)) *
          softAttack;
        data[i] = h;
        energy += h * h;
      }
      const norm = Math.sqrt(0.16 / Math.max(energy, 1e-9));
      for (let i = preSamples; i < len; i++) {
        data[i] = data[i]! * norm;
      }
    }
    return ir;
  }

  /** Deterministic white (1.0s), pink (1.0s Paul Kellet), and brown (0.6s) noise buffers. */
  private buildNoisePool(ctx: BaseAudioContext): void {
    const fs = ctx.sampleRate || 48000;
    const prng = mulberry32(0x9e3779b9);

    const wLen = Math.max(1, Math.floor(1.0 * fs));
    const wBuf = ctx.createBuffer(1, wLen, fs);
    const wData = wBuf.getChannelData(0);
    for (let i = 0; i < wLen; i++) wData[i] = prng() * 2 - 1;

    const pLen = Math.max(1, Math.floor(1.0 * fs));
    const pBuf = ctx.createBuffer(1, pLen, fs);
    const pData = pBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pLen; i++) {
      const w = prng() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      pData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11));
      b6 = w * 0.115926;
    }

    const brLen = Math.max(1, Math.floor(0.6 * fs));
    const brBuf = ctx.createBuffer(1, brLen, fs);
    const brData = brBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < brLen; i++) {
      const w = prng() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      brData[i] = Math.max(-1, Math.min(1, last * 3.5));
    }

    this.whiteBuf = wBuf;
    this.pinkBuf = pBuf;
    this.brownBuf = brBuf;
  }

  private ensureContext(): BaseAudioContext | null {
    if (this.muted || this.volume <= 0) return null;

    try {
      if (!this.ctx) {
        let ctx: BaseAudioContext | null = null;
        if (this.opts.contextFactory) {
          ctx = this.opts.contextFactory();
        } else if (typeof window !== "undefined") {
          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext })
              .webkitAudioContext;
          if (!AudioCtx) return null;
          ctx = new AudioCtx({ latencyHint: "interactive" });
        }
        if (!ctx) return null;

        // Master chain: MasterSum -> 30Hz HPF -> DynamicsCompressor -> 1025-pt WaveShaper -> MasterGain -> dest
        const masterSum = ctx.createGain();
        masterSum.gain.value = 1.0;

        const subsonicHpf = ctx.createBiquadFilter();
        subsonicHpf.type = "highpass";
        subsonicHpf.frequency.value = 30;
        subsonicHpf.Q.value = 0.707;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 10;
        comp.ratio.value = 3.5;
        comp.attack.value = 0.008;
        comp.release.value = 0.18;

        const shaper = ctx.createWaveShaper();
        shaper.curve = this.buildSoftClipCurve();
        shaper.oversample = "2x";

        const masterGain = ctx.createGain();
        masterGain.gain.value = this.computeMasterGainValue();

        masterSum.connect(subsonicHpf);
        subsonicHpf.connect(comp);
        comp.connect(shaper);
        shaper.connect(masterGain);
        masterGain.connect(ctx.destination);

        // Fatigue shelf (4 kHz, 0 <-> -3.0 dB) + Foil/UI trim (-1.5 dB)
        const fatigueFilter = ctx.createBiquadFilter();
        fatigueFilter.type = "highshelf";
        fatigueFilter.frequency.value = 4000;
        fatigueFilter.gain.value = this.fatigueSofteningActive ? -3.0 : 0;
        fatigueFilter.connect(masterSum);

        const foilUiTrim = ctx.createGain();
        foilUiTrim.gain.value = this.fatigueSofteningActive ? 0.841 : 1.0;
        foilUiTrim.connect(fatigueFilter);

        // Parallel Reverb Aux chain with POST-convolver ReverbReturnDuck (A-F5)
        const reverbSendBus = ctx.createGain();
        reverbSendBus.gain.value = 1.0;

        const wetHpf = ctx.createBiquadFilter();
        wetHpf.type = "highpass";
        wetHpf.frequency.value = 200;

        const convolver = ctx.createConvolver();
        convolver.normalize = false;

        const wetLpf = ctx.createBiquadFilter();
        wetLpf.type = "lowpass";
        wetLpf.frequency.value = 5500;

        const reverbReturnDuck = ctx.createGain();
        reverbReturnDuck.gain.value = 1.0;

        reverbSendBus.connect(wetHpf);
        wetHpf.connect(convolver);
        convolver.connect(wetLpf);
        wetLpf.connect(reverbReturnDuck);
        reverbReturnDuck.connect(masterSum);

        // Sub-buses with parallel aux sends
        const makeBus = (
          gainVal: number,
          dryTarget: AudioNode,
          reverbSendVal: number,
        ): GainNode => {
          const b = ctx!.createGain();
          b.gain.value = gainVal;
          b.connect(dryTarget);
          if (reverbSendVal > 0) {
            const send = ctx!.createGain();
            send.gain.value = reverbSendVal;
            b.connect(send);
            send.connect(reverbSendBus);
          }
          return b;
        };

        this.foilBus = makeBus(0.55, foilUiTrim, 0.03);
        this.uiBus = makeBus(0.45, foilUiTrim, 0.05);
        this.riserBus = makeBus(0.5, fatigueFilter, 0.18);
        this.impactTier12Bus = makeBus(0.85, fatigueFilter, 0.16);
        this.impactClimaxBus = makeBus(
          0.85,
          this.smartSuspenseProtect ? masterSum : fatigueFilter,
          0.3,
        );
        this.climaxBypassConnected = this.smartSuspenseProtect;

        this.ctx = ctx;
        this.masterSum = masterSum;
        this.masterGain = masterGain;
        this.fatigueFilter = fatigueFilter;
        this.foilUiTrim = foilUiTrim;
        this.reverbSendBus = reverbSendBus;
        this.reverbConvolver = convolver;
        this.reverbReturnDuck = reverbReturnDuck;

        // Deterministic noise pool (<0.5ms sync) & missing-fundamental PeriodicWave
        this.buildNoisePool(ctx);
        if (typeof ctx.createPeriodicWave === "function") {
          this.heartbeatWave = ctx.createPeriodicWave(
            new Float32Array(5),
            new Float32Array([0, 1.0, 0.42, 0.24, 0.1]),
            { disableNormalization: false },
          );
        }

        // Mount IR synchronously for OfflineAudioContext / tests, or deferred 1 microtask for instant gesture unlock
        const mountIr = () => {
          try {
            if (!this.irReady && this.ctx && this.reverbConvolver) {
              this.reverbConvolver.buffer = this.buildDualBandIr(this.ctx);
              this.irReady = true;
            }
          } catch {
            // Safe fallback
          }
        };
        const isOffline =
          typeof OfflineAudioContext !== "undefined" &&
          ctx instanceof OfflineAudioContext;
        if (this.opts.syncIrInit || isOffline) {
          mountIr();
        } else {
          queueMicrotask(mountIr);
        }

        // Lifecycle listeners: statechange (incl. iOS "interrupted") & visibilitychange (A-F7)
        if (this.opts.attachLifecycleListeners !== false && typeof document !== "undefined") {
          const rt = ctx as AudioContext;
          if (typeof rt.addEventListener === "function") {
            rt.addEventListener("statechange", () => {
              const st = String(rt.state);
              if (!this.muted && (st === "interrupted" || st === "suspended")) {
                if (!document.hidden && typeof rt.resume === "function") {
                  void rt.resume().catch(() => {});
                }
              }
            });
          }
          this.visibilityListener = () => {
            try {
              if (!this.ctx || !this.masterGain) return;
              const rtCtx = this.ctx as AudioContext;
              if (document.hidden) {
                this.masterGain.gain.setTargetAtTime(
                  EXP_FLOOR,
                  this.ctx.currentTime,
                  0.005,
                );
                setTimeout(() => {
                  if (document.hidden && typeof rtCtx.suspend === "function") {
                    void rtCtx.suspend().catch(() => {});
                  }
                }, 18);
              } else if (!this.muted) {
                if (typeof rtCtx.resume === "function") {
                  void rtCtx.resume().catch(() => {});
                }
                this.masterGain.gain.setTargetAtTime(
                  this.computeMasterGainValue(),
                  this.ctx.currentTime,
                  0.015,
                );
              }
            } catch {
              // Safe no-op
            }
          };
          document.addEventListener("visibilitychange", this.visibilityListener);
        }
      }

      const isOffline =
        typeof OfflineAudioContext !== "undefined" &&
        this.ctx instanceof OfflineAudioContext;
      if (!isOffline) {
        const rt = this.ctx as AudioContext;
        const st = String(rt.state);
        if ((st === "suspended" || st === "interrupted") && typeof rt.resume === "function") {
          void rt.resume().catch(() => {});
        }
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  /** Cleanly close AudioContext & remove visibility listeners on app unmount (A-F7). */
  disposeEngine(): void {
    this.stopTearTension();
    for (const v of Array.from(this.activeVoices)) {
      v.abort(0.01);
    }
    this.activeVoices.clear();
    if (this.visibilityListener && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.visibilityListener);
      this.visibilityListener = null;
    }
    try {
      const rt = this.ctx as AudioContext | null;
      if (rt && typeof rt.close === "function") {
        void rt.close().catch(() => {});
      }
    } catch {
      // Safe no-op
    }
    this.ctx = null;
    this.irReady = false;
  }

  private getBusNode(bus: AudioBusId): GainNode | null {
    switch (bus) {
      case "foil":
        return this.foilBus;
      case "ui":
        return this.uiBus;
      case "riser":
        return this.riserBus;
      case "impactTier12":
        return this.impactTier12Bus;
      case "impactClimax":
        return this.impactClimaxBus;
    }
  }

  /**
   * 3-Class hardware-latency adaptive A/V scheduler (Dir3 §3.3 A3-A):
   * Accounts for 6ms compressor lookahead + baseLatency + 0.70 * outputLatency.
   */
  scheduleAt(
    offsetSec: number = 0,
    schedClass: 1 | 2 | 3 = 1,
    baseTimeSec?: number,
  ): number {
    const ctx = this.ctx;
    if (!ctx) return 0;
    const now = ctx.currentTime;
    const isOffline =
      typeof OfflineAudioContext !== "undefined" &&
      ctx instanceof OfflineAudioContext;
    if (isOffline) {
      return Math.max(0, (baseTimeSec ?? now) + Math.max(0, offsetSec));
    }
    const rt = ctx as AudioContext & { baseLatency?: number; outputLatency?: number };
    const baseLat =
      typeof rt.baseLatency === "number" && Number.isFinite(rt.baseLatency)
        ? Math.min(0.06, Math.max(0, rt.baseLatency))
        : 0;
    const rawOut =
      typeof rt.outputLatency === "number" &&
      Number.isFinite(rt.outputLatency) &&
      rt.outputLatency > 0
        ? rt.outputLatency
        : this.isIosLike
          ? 0.025
          : 0.015;
    const outLat = Math.min(0.12, Math.max(0, rawOut));
    const pipeComp = 0.006 + baseLat + 0.7 * outLat;
    const deltaComp = Math.min(0.014, Math.max(-0.08, 0.016 + 0.008 - pipeComp));

    const anchor = baseTimeSec ?? now;
    if (schedClass === 1) {
      const lead = Math.min(0.014, Math.max(0.003, deltaComp));
      return anchor + Math.max(0, offsetSec) + lead;
    }
    if (schedClass === 2) {
      return anchor + Math.max(0, offsetSec);
    }
    // Class III choreographed hit (>=100ms): pre-fire up to 80ms on mobile/BT to absorb output latency
    return anchor + Math.max(0.003, offsetSec + deltaComp);
  }

  /** 3-bin anti-machine-gun micro-variation returning normalized scalar in [-1, +1] never repeating lastBin. */
  nextMicroJitter(channel: string): number {
    const last = this.lastBinByChannel.get(channel) ?? -1;
    const bins = [0, 1, 2].filter((b) => b !== last);
    const chosen = bins[Math.floor(this.jitterRng() * bins.length)] ?? 1;
    this.lastBinByChannel.set(channel, chosen);
    const u = this.jitterRng();
    if (chosen === 0) return -1 + u * 0.65; // [-1, -0.35]
    if (chosen === 1) return -0.25 + u * 0.5; // [-0.25, +0.25]
    return 0.35 + u * 0.65; // [+0.35, +1]
  }

  /** Hysteresis fatigue tracker shared with Dir2 Tier-2 visual budget (A4-A). */
  recordPackOpenForFatigue(batchPacks: number, nowMs: number = Date.now()): boolean {
    this.lastActivityAt = nowMs;
    this.packOpenHistory.push({ ts: nowMs, packs: Math.max(1, batchPacks) });
    this.evaluateFatigueState(nowMs);
    return this.fatigueSofteningActive;
  }

  recordRapidSkipForFatigue(nowMs: number = Date.now()): boolean {
    this.lastActivityAt = nowMs;
    this.rapidSkipHistory.push(nowMs);
    this.evaluateFatigueState(nowMs);
    return this.fatigueSofteningActive;
  }

  evaluateFatigueState(nowMs: number = Date.now()): boolean {
    const cutoff = nowMs - 30_000;
    this.packOpenHistory = this.packOpenHistory.filter((x) => x.ts >= cutoff);
    this.rapidSkipHistory = this.rapidSkipHistory.filter((t) => t >= cutoff);
    const packsIn30s = this.packOpenHistory.reduce((s, x) => s + x.packs, 0);
    const actionsIn30s = this.packOpenHistory.length;
    const skipsIn30s = this.rapidSkipHistory.length;
    const idleMs = this.lastActivityAt > 0 ? nowMs - this.lastActivityAt : 0;

    let nextActive = this.fatigueSofteningActive;
    if (!nextActive) {
      if ((packsIn30s > 12 && actionsIn30s >= 3) || skipsIn30s >= 5) {
        nextActive = true;
      }
    } else if (packsIn30s <= 8 || idleMs >= 12_000) {
      nextActive = false;
    }

    if (nextActive !== this.fatigueSofteningActive) {
      this.fatigueSofteningActive = nextActive;
      this.applyFatigueNodes(nextActive);
    }
    return this.fatigueSofteningActive;
  }

  private applyFatigueNodes(active: boolean): void {
    try {
      if (!this.ctx || !this.fatigueFilter || !this.foilUiTrim) return;
      const now = this.ctx.currentTime;
      const tau = active ? 0.65 : 1.35; // t95 = 1.95s enter / 4.04s recover
      this.fatigueFilter.gain.setTargetAtTime(active ? -3.0 : 0.0, now, tau);
      this.foilUiTrim.gain.setTargetAtTime(active ? 0.841 : 1.0, now, tau);
    } catch {
      // Safe no-op
    }
  }

  /** Priority-aware voice allocator enforcing hard MAX_VOICES = 16 ceiling (A-F6). */
  private allocateVoice(
    priority: VoicePriority,
    gain: GainNode,
    sources: AudioScheduledSourceNode[],
    nodes: AudioNode[],
    effects?: EffectController,
  ): VoiceHandle {
    if (this.activeVoices.size >= MAX_VOICES) {
      let victim: VoiceHandle | null = null;
      for (const v of this.activeVoices) {
        if (v.priority > priority) continue;
        if (
          !victim ||
          v.priority < victim.priority ||
          (v.priority === victim.priority && v.startedAt < victim.startedAt)
        ) {
          victim = v;
        }
      }
      if (!victim) {
        for (const v of this.activeVoices) {
          if (!victim || v.startedAt < victim.startedAt) victim = v;
        }
      }
      victim?.abort(0.008);
    }

    const ctx = this.ctx;
    const handle: VoiceHandle = {
      priority,
      startedAt: ctx ? ctx.currentTime : 0,
      gain,
      sources,
      nodes,
      packOwned: Boolean(effects),
      ended: false,
      cleanup: () => {
        if (handle.ended) return;
        handle.ended = true;
        this.activeVoices.delete(handle);
        for (const n of handle.nodes) {
          try {
            n.disconnect();
          } catch {
            // ignore
          }
        }
      },
      abort: (fadeSec = 0.01) => {
        if (handle.ended) return;
        const c = this.ctx;
        const running = c && String((c as AudioContext).state) === "running";
        if (running && c) {
          try {
            const now = c.currentTime;
            cancelAndHoldSafe(handle.gain.gain, now);
            handle.gain.gain.linearRampToValueAtTime(EXP_FLOOR, now + fadeSec);
            for (const s of handle.sources) {
              try {
                s.stop(now + fadeSec + 0.002);
              } catch {
                // ignore
              }
            }
          } catch {
            // ignore
          }
          // Immediate tracking release + deferred disconnect after fade completes
          this.activeVoices.delete(handle);
          setTimeout(() => handle.cleanup(), Math.ceil(fadeSec * 1000) + 16);
        } else {
          for (const s of handle.sources) {
            try {
              s.stop();
            } catch {
              // ignore
            }
          }
          handle.cleanup();
        }
      },
    };

    this.activeVoices.add(handle);
    const primary = sources[0];
    if (primary) {
      primary.onended = () => handle.cleanup();
    }
    effects?.trackVoice(handle);
    return handle;
  }

  /** Duck reverb return gain post-convolver (essential for true >=35 dB M07 silence dip). */
  duckReverbReturn(
    targetGain: number,
    atSec: number,
    rampSec: number,
    restoreAtSec?: number,
    restoreRampSec: number = 0.008,
  ): void {
    try {
      if (!this.ctx || !this.reverbReturnDuck) return;
      const g = this.reverbReturnDuck.gain;
      const safeTarget = clampPos(targetGain);
      g.setValueAtTime(Math.max(EXP_FLOOR, g.value || 1), atSec);
      g.exponentialRampToValueAtTime(safeTarget, atSec + Math.max(0.003, rampSec));
      if (restoreAtSec !== undefined) {
        g.setValueAtTime(safeTarget, restoreAtSec);
        g.linearRampToValueAtTime(1.0, restoreAtSec + Math.max(0.004, restoreRampSec));
      }
    } catch {
      // Safe no-op
    }
  }

  /** Priority duck Foil/UI buses by -6 dB during Tier 3-4 climax hits. */
  duckBus(bus: "foil" | "ui", atSec: number, holdSec: number = 0.35): void {
    try {
      const node = this.getBusNode(bus);
      if (!node || !this.ctx) return;
      const base = bus === "foil" ? 0.55 : 0.45;
      node.gain.setValueAtTime(base, atSec);
      node.gain.linearRampToValueAtTime(base * 0.5, atSec + 0.015);
      node.gain.setValueAtTime(base * 0.5, atSec + holdSec);
      node.gain.linearRampToValueAtTime(base, atSec + holdSec + 0.14);
    } catch {
      // Safe no-op
    }
  }

  /** Primitive 1: Click-free tonal synthesizer (attack >= 3ms, 0 exponential-to-0, full disconnect). */
  playTone(p: ToneParams): VoiceHandle | null {
    try {
      const ctx = this.ensureContext();
      const targetBus = this.getBusNode(p.bus);
      if (!ctx || !targetBus) return null;

      const t0 = p.startAt ?? this.scheduleAt(0, 1);
      const attack = Math.max(MIN_ATTACK_SEC, p.attackSec);
      const decay = Math.max(0.012, p.decaySec);
      const peak = clampPos(p.gainPeak);

      const osc = ctx.createOscillator();
      if (p.periodicWave) {
        osc.setPeriodicWave(p.periodicWave);
      } else {
        osc.type = p.wave ?? "triangle";
      }
      osc.frequency.setValueAtTime(Math.max(20, p.freqStart), t0);
      if (p.freqEnd !== undefined && p.freqEnd !== p.freqStart) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, p.freqEnd),
          t0 + Math.max(0.01, p.freqDurSec ?? decay),
        );
      }
      if (p.detuneCents) {
        osc.detune.setValueAtTime(p.detuneCents, t0);
      }

      const nodes: AudioNode[] = [osc];
      let tail: AudioNode = osc;

      if (p.filterType && p.filterFreqStart) {
        const flt = ctx.createBiquadFilter();
        flt.type = p.filterType;
        flt.frequency.setValueAtTime(Math.max(40, p.filterFreqStart), t0);
        if (p.filterFreqEnd && p.filterFreqEnd !== p.filterFreqStart) {
          flt.frequency.exponentialRampToValueAtTime(
            Math.max(40, p.filterFreqEnd),
            t0 + decay,
          );
        }
        if (p.filterQ) flt.Q.value = p.filterQ;
        tail.connect(flt);
        tail = flt;
        nodes.push(flt);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(EXP_FLOOR, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + attack);
      gain.gain.exponentialRampToValueAtTime(EXP_FLOOR, t0 + attack + decay);
      tail.connect(gain);
      tail = gain;
      nodes.push(gain);

      if (
        !this.reducedMotion &&
        p.pan &&
        Math.abs(p.pan) > 0.01 &&
        typeof ctx.createStereoPanner === "function"
      ) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.min(1, Math.max(-1, p.pan)), t0);
        tail.connect(panner);
        tail = panner;
        nodes.push(panner);
      }

      tail.connect(targetBus);
      const handle = this.allocateVoice(p.priority ?? 2, gain, [osc], nodes, p.effects);
      osc.start(t0);
      osc.stop(t0 + attack + decay + 0.012);
      return handle;
    } catch {
      return null;
    }
  }

  /** Primitive 2: Filtered deterministic noise synthesizer (white / pink / brown). */
  playNoise(p: NoiseParams): VoiceHandle | null {
    try {
      const ctx = this.ensureContext();
      const targetBus = this.getBusNode(p.bus);
      if (!ctx || !targetBus) return null;

      const buf =
        p.color === "white"
          ? this.whiteBuf
          : p.color === "pink"
            ? this.pinkBuf
            : this.brownBuf;
      if (!buf) return null;

      const t0 = p.startAt ?? this.scheduleAt(0, 1);
      const attack = Math.max(MIN_ATTACK_SEC, p.attackSec);
      const decay = Math.max(0.01, p.decaySec);
      const totalDur = Math.max(attack + decay + 0.01, p.durationSec ?? attack + decay + 0.01);
      const peak = clampPos(p.gainPeak);

      const src = ctx.createBufferSource();
      src.buffer = buf;
      const nodes: AudioNode[] = [src];
      let tail: AudioNode = src;

      if (p.hpFreq) {
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.setValueAtTime(Math.max(20, p.hpFreq), t0);
        tail.connect(hp);
        tail = hp;
        nodes.push(hp);
      }
      if (p.lpFreq) {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(Math.max(80, p.lpFreq), t0);
        tail.connect(lp);
        tail = lp;
        nodes.push(lp);
      }
      if (p.bpFreqStart) {
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(Math.max(60, p.bpFreqStart), t0);
        if (p.bpFreqEnd && p.bpFreqEnd !== p.bpFreqStart) {
          bp.frequency.exponentialRampToValueAtTime(
            Math.max(60, p.bpFreqEnd),
            t0 + attack + decay,
          );
        }
        bp.Q.value = p.bpQ ?? 1.8;
        tail.connect(bp);
        tail = bp;
        nodes.push(bp);
      }
      if (p.peakFreq && p.peakGainDb) {
        const pk = ctx.createBiquadFilter();
        pk.type = "peaking";
        pk.frequency.setValueAtTime(p.peakFreq, t0);
        pk.gain.setValueAtTime(p.peakGainDb, t0);
        pk.Q.value = p.peakQ ?? 1.6;
        tail.connect(pk);
        tail = pk;
        nodes.push(pk);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(EXP_FLOOR, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + attack);
      gain.gain.exponentialRampToValueAtTime(EXP_FLOOR, t0 + attack + decay);
      tail.connect(gain);
      tail = gain;
      nodes.push(gain);

      if (
        !this.reducedMotion &&
        p.pan &&
        Math.abs(p.pan) > 0.01 &&
        typeof ctx.createStereoPanner === "function"
      ) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(Math.min(1, Math.max(-1, p.pan)), t0);
        tail.connect(panner);
        tail = panner;
        nodes.push(panner);
      }

      tail.connect(targetBus);
      const handle = this.allocateVoice(p.priority ?? 2, gain, [src], nodes, p.effects);
      const maxOffset = Math.max(0, buf.duration - totalDur - 0.02);
      const offset =
        p.offsetSec !== undefined
          ? Math.min(maxOffset, Math.max(0, p.offsetSec))
          : maxOffset > 0
            ? (this.noiseCursor = (this.noiseCursor + 0.17) % maxOffset)
            : 0;
      src.start(t0, offset, Math.min(totalDur, buf.duration - offset));
      return handle;
    } catch {
      return null;
    }
  }

  /** Primitive 3: Multi-voice D-major chord player with ±4c JND-safe micro-variation. */
  playChord(
    bus: AudioBusId,
    notes: readonly ChordNoteSpec[],
    startAt?: number,
    priority: VoicePriority = 3,
    effects?: EffectController,
    detuneChannel = "chord",
  ): void {
    const ctx = this.ensureContext();
    const targetBus = this.getBusNode(bus);
    if (!ctx || !targetBus) return;

    const baseTime = startAt ?? this.scheduleAt(0, 2);
    const micro = this.nextMicroJitter(detuneChannel);
    const detuneCents = micro * 4.0; // Strictly locked <= ±4 cents (Wier et al. 1977 JND)
    const lpJitter = 1 + micro * 0.05;

    for (const n of notes) {
      const t = baseTime + n.staggerSec;
      const osc = ctx.createOscillator();
      osc.type = n.wave;
      osc.frequency.setValueAtTime(n.freq, t);
      osc.detune.setValueAtTime(detuneCents, t);

      const nodes: AudioNode[] = [osc];
      let tail: AudioNode = osc;

      if (n.lpStart) {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(n.lpStart * lpJitter, t);
        if (n.lpPeak && n.lpPeakAt) {
          lp.frequency.exponentialRampToValueAtTime(n.lpPeak * lpJitter, t + n.lpPeakAt);
        }
        if (n.lpEnd) {
          lp.frequency.exponentialRampToValueAtTime(
            n.lpEnd * lpJitter,
            t + n.attackSec + n.decaySec,
          );
        }
        tail.connect(lp);
        tail = lp;
        nodes.push(lp);
      }

      const gain = ctx.createGain();
      const atk = Math.max(MIN_ATTACK_SEC, n.attackSec);
      const dec = Math.max(0.03, n.decaySec);
      gain.gain.setValueAtTime(EXP_FLOOR, t);
      gain.gain.linearRampToValueAtTime(clampPos(n.gain), t + atk);
      gain.gain.exponentialRampToValueAtTime(EXP_FLOOR, t + atk + dec);
      tail.connect(gain);
      tail = gain;
      nodes.push(gain);

      if (
        !this.reducedMotion &&
        n.pan &&
        Math.abs(n.pan) > 0.01 &&
        typeof ctx.createStereoPanner === "function"
      ) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(n.pan, t);
        tail.connect(panner);
        tail = panner;
        nodes.push(panner);
      }

      tail.connect(targetBus);
      this.allocateVoice(priority, gain, [osc], nodes, effects);
      osc.start(t);
      osc.stop(t + atk + dec + 0.015);
    }
  }

  // ==========================================================================
  // Core First-Screen Recipes (UI Tick, M01-M07, M09 Standard Flip & Chords)
  // ==========================================================================

  /** Soft UI tap tick (45ms cooldown, ±25 cents micro-variation, never bound to packEffects). */
  playUiTick(): void {
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (nowMs - this.lastUiAt < 45) return;
    this.lastUiAt = nowMs;
    const j = this.nextMicroJitter("ui_tick");
    this.playTone({
      bus: "ui",
      wave: "triangle",
      freqStart: 587.33,
      freqEnd: 293.66,
      freqDurSec: 0.032,
      gainPeak: 0.095,
      attackSec: 0.004,
      decaySec: 0.036,
      filterType: "lowpass",
      filterFreqStart: 1600,
      detuneCents: j * 25,
      priority: 1,
    });
  }

  /** M01: Cold matte anodized titanium foil touch (<= 50ms, 32ms dry). */
  playFoilTouch(effects?: EffectController): void {
    const t0 = this.scheduleAt(0, 1);
    const iosBoost = this.isIosLike ? 1.19 : 1.0; // +1.5 dB near-field transient substitute
    this.playTone({
      bus: "foil",
      wave: "sine",
      freqStart: 160,
      freqEnd: 95,
      freqDurSec: 0.018,
      gainPeak: 0.063 * iosBoost,
      attackSec: 0.003,
      decaySec: 0.018,
      startAt: t0,
      priority: 1,
      effects,
    });
    this.playNoise({
      bus: "foil",
      color: "white",
      bpFreqStart: 3100,
      bpQ: 4.2,
      gainPeak: 0.079 * iosBoost,
      attackSec: 0.003,
      decaySec: 0.024,
      startAt: t0,
      priority: 1,
      effects,
    });
  }

  /**
   * M02: Piecewise pseudo-haptic tear friction grain + Seg-2 continuous tension bed.
   * Strictly pure function of gesture (u, velocityPxPerMs): zero dependence on rarity/pity!
   */
  playTearFriction(
    uRaw: number,
    velocityPxPerMs: number = 0.25,
    effects?: EffectController,
  ): void {
    const u = Math.min(1, Math.max(0, Number.isFinite(uRaw) ? uRaw : 0));
    const v = Math.max(0, Number.isFinite(velocityPxPerMs) ? velocityPxPerMs : 0);
    if (v < 0.03) return; // Stationary deadzone

    const vHat = Math.min(1, v / 0.8);
    const minIntervalMs = Math.min(50, Math.max(38, 50 - 14 * vHat));
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (nowMs - this.lastFrictionAt < minIntervalMs) return;
    this.lastFrictionAt = nowMs;

    const pVis = computeVisualTearProgress(u);
    const R = u >= 0.15 && u < 0.3 ? (u - 0.15) / 0.15 : 0;
    const fBase =
      u < 0.15
        ? 1400 + 4000 * u
        : u < 0.3
          ? 2000 + 1600 * Math.pow(R, 1.35)
          : Math.min(4300, 3600 + 1000 * (u - 0.3));
    const jitter = this.nextMicroJitter("foil_grain") * 0.06;
    const fc = Math.min(4800, Math.max(1400, (fBase + 500 * vHat) * (1 + jitter)));
    const qRaw =
      u < 0.15
        ? 2.2 + 4.0 * u
        : u < 0.3
          ? 2.8 + 2.0 * R
          : Math.max(2.6, 4.8 - (2.2 / 0.7) * (u - 0.3));
    const q = this.reducedMotion ? Math.min(3.6, qRaw) : qRaw;
    const gGrain =
      (0.14 + 0.14 * pVis + 0.1 * R) * (0.55 + 0.45 * vHat) * (u >= 0.3 ? 0.63 : 1.0);
    const pan = this.reducedMotion ? 0 : -0.18 + 0.36 * pVis;
    const t0 = this.scheduleAt(0, 1);

    this.playNoise({
      bus: "foil",
      color: "white",
      bpFreqStart: fc,
      bpQ: q,
      gainPeak: Math.min(0.28, Math.max(0.077, gGrain)),
      attackSec: 0.008,
      decaySec: 0.044,
      startAt: t0,
      pan,
      priority: 1,
      effects,
    });

    // Seg-2 continuous tension bed (0.15 <= u < 0.30)
    if (R > 0) {
      this.updateTearTension(R);
    } else {
      this.stopTearTension();
    }
  }

  private updateTearTension(R: number): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.foilBus || !this.whiteBuf) return;
      const now = ctx.currentTime;
      if (!this.tensionSrc || !this.tensionFilter || !this.tensionGain) {
        const src = ctx.createBufferSource();
        src.buffer = this.whiteBuf;
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = 5.5;
        const g = ctx.createGain();
        g.gain.setValueAtTime(EXP_FLOOR, now);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.foilBus);
        src.start(now);
        this.tensionSrc = src;
        this.tensionFilter = bp;
        this.tensionGain = g;
      }
      this.tensionFilter.frequency.setTargetAtTime(2600 + 1400 * R, now, 0.015);
      this.tensionGain.gain.setTargetAtTime(
        EXP_FLOOR + 0.045 * Math.pow(R, 1.5),
        now,
        0.015,
      );
    } catch {
      // Safe no-op
    }
  }

  stopTearTension(): void {
    try {
      if (this.tensionGain && this.ctx) {
        const now = this.ctx.currentTime;
        cancelAndHoldSafe(this.tensionGain.gain, now);
        this.tensionGain.gain.linearRampToValueAtTime(EXP_FLOOR, now + 0.015);
      }
      const src = this.tensionSrc;
      const flt = this.tensionFilter;
      const g = this.tensionGain;
      this.tensionSrc = null;
      this.tensionFilter = null;
      this.tensionGain = null;
      if (src) {
        try {
          src.stop(this.ctx ? this.ctx.currentTime + 0.018 : undefined);
        } catch {
          // ignore
        }
      }
      setTimeout(() => {
        try {
          src?.disconnect();
          flt?.disconnect();
          g?.disconnect();
        } catch {
          // ignore
        }
      }, 28);
    } catch {
      // Safe no-op
    }
  }

  /** M03: Gentle foil fold-back rebound (15–29.9% ONLY; <15% strictly silent!). */
  playTearRebound(progress: number, effects?: EffectController): void {
    this.stopTearTension();
    if (!Number.isFinite(progress) || progress < 0.15 || progress >= 0.3) return;
    const t0 = this.scheduleAt(0, 1);
    if (this.reducedMotion) {
      this.playNoise({
        bus: "foil",
        color: "white",
        hpFreq: 400,
        bpFreqStart: 2000,
        bpFreqEnd: 950,
        bpQ: 1.8,
        gainPeak: 0.07,
        attackSec: 0.006,
        decaySec: 0.082,
        startAt: t0,
        priority: 1,
        effects,
      });
      return;
    }
    this.playNoise({
      bus: "foil",
      color: "white",
      hpFreq: 400,
      bpFreqStart: 2400,
      bpFreqEnd: 1100,
      bpQ: 1.8,
      gainPeak: 0.079,
      attackSec: 0.006,
      decaySec: 0.055,
      startAt: t0,
      priority: 1,
      effects,
    });
    this.playNoise({
      bus: "foil",
      color: "white",
      hpFreq: 400,
      bpFreqStart: 1500,
      bpFreqEnd: 950,
      bpQ: 1.8,
      gainPeak: 0.045,
      attackSec: 0.008,
      decaySec: 0.085,
      startAt: t0 + 0.058,
      priority: 1,
      effects,
    });
  }

  /** M04: Locked foil tear snap (18ms air burst + vacuum thump + tail, <= 110ms). */
  playTearSnap(effects?: EffectController, startAtOverride?: number): void {
    this.stopTearTension();
    const t0 = startAtOverride ?? this.scheduleAt(0, 1);
    const iosBoost = this.isIosLike ? 1.26 : 1.0; // +2.0 dB near-field substitute
    // Layer A: 18ms crisp air burst
    this.playNoise({
      bus: "foil",
      color: "white",
      hpFreq: 2400,
      peakFreq: 4800,
      peakGainDb: 4,
      peakQ: 1.6,
      gainPeak: Math.min(0.5, 0.398 * iosBoost),
      attackSec: 0.003,
      decaySec: 0.015,
      startAt: t0,
      priority: 2,
      effects,
    });
    // Layer B: Vacuum thump + mobile 2nd harmonic
    this.playTone({
      bus: "foil",
      wave: "sine",
      freqStart: 190,
      freqEnd: 58,
      freqDurSec: 0.055,
      gainPeak: 0.224,
      attackSec: 0.003,
      decaySec: 0.07,
      startAt: t0,
      priority: 2,
      effects,
    });
    this.playTone({
      bus: "foil",
      wave: "sine",
      freqStart: 380,
      freqEnd: 116,
      freqDurSec: 0.055,
      gainPeak: 0.1 * iosBoost,
      attackSec: 0.003,
      decaySec: 0.055,
      startAt: t0,
      priority: 1,
      effects,
    });
    // Layer C: Seal rip tail (omitted in reducedMotion to finish <= 90ms)
    if (!this.reducedMotion) {
      this.playNoise({
        bus: "foil",
        color: "white",
        bpFreqStart: 3600,
        bpFreqEnd: 1600,
        bpQ: 2.0,
        gainPeak: 0.126,
        attackSec: 0.008,
        decaySec: 0.09,
        startAt: t0 + 0.018,
        priority: 1,
        effects,
      });
    }
  }

  /** M05: Shortcut tap / batch re-open foil tear (180ms standard / 120ms reducedMotion). */
  playQuickTear(effects?: EffectController): void {
    this.stopTearTension();
    const base = this.scheduleAt(0, 2);
    if (this.reducedMotion) {
      this.playNoise({
        bus: "foil",
        color: "white",
        bpFreqStart: 2200,
        bpQ: 3.0,
        gainPeak: 0.14,
        attackSec: 0.006,
        decaySec: 0.036,
        startAt: base,
        priority: 2,
        effects,
      });
      this.playTearSnap(effects, base + 0.06);
      return;
    }
    this.playNoise({
      bus: "foil",
      color: "white",
      bpFreqStart: 2100,
      bpQ: 3.0,
      gainPeak: 0.158,
      attackSec: 0.006,
      decaySec: 0.036,
      startAt: base,
      priority: 2,
      effects,
    });
    this.playNoise({
      bus: "foil",
      color: "white",
      bpFreqStart: 3900,
      bpQ: 3.8,
      gainPeak: 0.224,
      attackSec: 0.006,
      decaySec: 0.042,
      startAt: base + 0.042,
      priority: 2,
      effects,
    });
    this.playTearSnap(effects, base + 0.1);
  }

  /**
   * M06: Anti-Soft-LDW matte archival ledger sound (F10 / Dixon et al. 2015).
   * Strictly routed to uiBus (5% wet), pitchless descending pink noise, Centroid <= 550 Hz,
   * peak <= -18 dBFS (>= 6 dB quieter than NEW SR+), duration <= 135ms, 65ms coalesce gate.
   */
  playDuplicateLedger(
    mode: "batch" | "single" = "batch",
    effects?: EffectController,
    startAtOverride?: number,
  ): void {
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (startAtOverride === undefined && nowMs - this.lastLedgerAt < 65) return;
    this.lastLedgerAt = nowMs;

    const t0 = startAtOverride ?? this.scheduleAt(0, 1);
    const j = this.nextMicroJitter("ledger");
    const freqScale = 1 + j * 0.07;

    if (mode === "single") {
      this.playNoise({
        bus: "ui",
        color: "pink",
        lpFreq: 900,
        bpFreqStart: Math.min(820, 720 * freqScale),
        bpFreqEnd: 410 * freqScale,
        bpQ: 1.1,
        gainPeak: 0.1, // -20 dBFS
        attackSec: 0.008,
        decaySec: 0.062,
        startAt: t0,
        priority: 1,
        effects,
      });
      return;
    }

    // Layer A: Heavy warm architectural paper slide
    this.playNoise({
      bus: "ui",
      color: "pink",
      lpFreq: 850,
      bpFreqStart: Math.min(680, 620 * freqScale),
      bpFreqEnd: 380 * freqScale,
      bpQ: 1.1,
      gainPeak: 0.118, // -18.5 dBFS
      attackSec: 0.014,
      decaySec: 0.095,
      startAt: t0,
      priority: 1,
      effects,
    });
    // Layer B: Soft paper settle thump (lowpassed 300 Hz, descending pitchless body)
    this.playTone({
      bus: "ui",
      wave: "triangle",
      freqStart: 135 * freqScale,
      freqEnd: 82 * freqScale,
      freqDurSec: 0.042,
      filterType: "lowpass",
      filterFreqStart: 300,
      gainPeak: 0.095, // -20.4 dBFS
      attackSec: 0.006,
      decaySec: 0.055,
      startAt: t0 + 0.028,
      priority: 1,
      effects,
    });
  }

  /**
   * M07: Anticipation riser + single-node PeriodicWave missing-fundamental heartbeat (SSR/UR)
   * + paired silence dip (dry 12ms -> 0.0003 + post-convolver ReverbReturnDuck 15ms -> -24 dB).
   * Reduced-motion: locks to 120ms/0ms neutral gentle lift (0 heartbeat overflow, A-F9).
   */
  playAnticipationRiser(
    tierHint: "low" | "sr" | "ssr" | "ur",
    durationMs: number,
    silenceMs: number,
    effects?: EffectController,
    startAtOverride?: number,
  ): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.riserBus) return;
      const t0 = startAtOverride ?? this.scheduleAt(0, 2);

      // A-F9: Reduced-motion skips long riser/heartbeat/silence completely (finishes <= 115ms)
      if (this.reducedMotion) {
        this.playTone({
          bus: "riser",
          wave: "triangle",
          freqStart: 220,
          freqEnd: 293.66,
          freqDurSec: 0.095,
          filterType: "lowpass",
          filterFreqStart: 900,
          gainPeak: 0.063, // -24 dBFS
          attackSec: 0.012,
          decaySec: 0.088,
          startAt: t0,
          priority: 2,
          effects,
        });
        return;
      }

      const activeSec = Math.max(0.08, (durationMs - silenceMs) / 1000);
      const silenceSec = Math.max(0, silenceMs / 1000);

      // Neutral harmonic sweep toward dominant A -> D (never plays full rarity chord)
      const isHigh = tierHint === "ssr" || tierHint === "ur";
      const endFreq =
        tierHint === "ur"
          ? 880
          : tierHint === "ssr"
            ? 659.26
            : tierHint === "sr"
              ? 554.37
              : 329.63;
      const peakGain =
        tierHint === "ur" ? 0.34 : tierHint === "ssr" ? 0.26 : tierHint === "sr" ? 0.2 : 0.14;

      const osc = ctx.createOscillator();
      osc.type = isHigh ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(220, t0); // A3 dominant anchor
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + activeSec);

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(800, t0);
      lp.frequency.exponentialRampToValueAtTime(
        tierHint === "ur" ? 3800 : isHigh ? 2600 : 1800,
        t0 + activeSec,
      );

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(EXP_FLOOR, t0);
      gain.gain.linearRampToValueAtTime(peakGain, t0 + Math.max(0.02, activeSec * 0.88));
      // 12ms smooth cut into deep silence floor (0.0003 = -70.5 dBFS)
      const cutEnd = t0 + activeSec + 0.012;
      gain.gain.exponentialRampToValueAtTime(0.0003, cutEnd);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.riserBus);
      this.allocateVoice(3, gain, [osc], [osc, lp, gain], effects);
      osc.start(t0);
      osc.stop(cutEnd + 0.004);

      // Post-convolver ReverbReturnDuck for >= 35 dB true physical silence dip (A-F5)
      if (silenceSec >= 0.05) {
        this.duckReverbReturn(
          0.063, // -24 dB
          t0 + activeSec,
          0.015,
          t0 + activeSec + silenceSec,
          0.008,
        );
      }

      // Single-node PeriodicWave missing-fundamental heartbeat (A1 55->38 Hz + 110/165/220 Hz)
      if (isHigh && activeSec >= 0.35) {
        const pulses = tierHint === "ur" ? 3 : 2;
        const step = activeSec / (pulses + 0.6);
        for (let i = 0; i < pulses; i++) {
          const th = t0 + step * i;
          // Guard: heartbeat must finish cleanly BEFORE silence window opens!
          if (th + 0.165 > t0 + activeSec) break;
          this.playTone({
            bus: "riser",
            periodicWave: this.heartbeatWave ?? undefined,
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
            startAt: th,
            priority: 3,
            effects,
          });
        }
      }
    } catch {
      // Safe silent fallback
    }
  }

  /**
   * M09: Card flip whoosh + zero-crossing paper settle + unified D-major reveal chord.
   * Honors anti-Soft-LDW: duplicate N/R routes cleanly to M06 matte ledger; duplicate SR/SSR/UR differentiated.
   */
  playCardFlip(
    rarity: Rarity,
    isNew: boolean,
    effects?: EffectController,
    options: { skipWhoosh?: boolean; startAt?: number; compact?: boolean } = {},
  ): void {
    // Anti-Soft-LDW gate: duplicate N/R strictly routes to uiBus pitchless matte ledger (A-F2)
    if (!isNew && (rarity === "N" || rarity === "R")) {
      this.playDuplicateLedger("single", effects, options.startAt);
      return;
    }

    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (options.startAt === undefined && nowMs - this.lastFlipAt < 35) return;
    this.lastFlipAt = nowMs;

    const tBase = options.startAt ?? this.scheduleAt(0, 2);
    const hitOffset = this.reducedMotion || options.skipWhoosh ? 0 : 0.13;
    const tHit = tBase + hitOffset;

    // Segment 1 (0..130ms): Card flip aerodynamic whoosh (skipped in reducedMotion)
    if (hitOffset > 0) {
      const j = this.nextMicroJitter("flip");
      this.playNoise({
        bus: "foil",
        color: "pink",
        bpFreqStart: 520 * (1 + j * 0.08),
        bpFreqEnd: 1350 * (1 + j * 0.08),
        bpQ: 1.2,
        gainPeak: 0.089, // -21 dBFS
        attackSec: 0.035,
        decaySec: 0.09,
        startAt: tBase,
        priority: 1,
        effects,
      });
    }

    // Segment 2 (130ms / 0ms RM): Paper face settle
    this.playNoise({
      bus: "foil",
      color: "white",
      bpFreqStart: 1450,
      bpQ: 1.6,
      gainPeak: 0.178,
      attackSec: 0.003,
      decaySec: 0.038,
      startAt: tHit,
      priority: 2,
      effects,
    });

    this.playSignatureChord(rarity, isNew, tHit, effects, options.compact);
  }

  /**
   * Unified D-major (A4 = 440.00 Hz, 12-TET) wide-voiced zero-roughness chords (A1-A).
   * Adjacent intervals strictly satisfy delta_f / CBW >= 0.63 (UR omits D5 to avoid 0.27 CBW roughness).
   */
  playSignatureChord(
    rarity: Rarity,
    isNew: boolean,
    startAt?: number,
    effects?: EffectController,
    compact = false,
  ): void {
    const t0 = startAt ?? this.scheduleAt(0, 2);
    if (!isNew && (rarity === "N" || rarity === "R")) {
      this.playDuplicateLedger("single", effects, t0);
      return;
    }

    if (rarity === "N") {
      // NEW N: pitchless matte paper tap
      this.playNoise({
        bus: "impactTier12",
        color: "white",
        lpFreq: 1800,
        bpFreqStart: 1100,
        bpQ: 1.8,
        gainPeak: 0.158,
        attackSec: 0.003,
        decaySec: 0.085,
        startAt: t0,
        priority: 2,
        effects,
      });
      this.playTone({
        bus: "impactTier12",
        wave: "sine",
        freqStart: 165,
        freqEnd: 95,
        freqDurSec: 0.032,
        gainPeak: 0.14,
        attackSec: 0.003,
        decaySec: 0.065,
        startAt: t0,
        priority: 2,
        effects,
      });
      return;
    }

    if (rarity === "R") {
      // NEW R: Open D5 fifth (D4 + A4)
      this.playChord(
        "impactTier12",
        [
          { freq: 293.66, wave: "triangle", gain: 0.16, staggerSec: 0, attackSec: 0.008, decaySec: 0.24, lpStart: 2200, pan: -0.08 },
          { freq: 440.0, wave: "triangle", gain: 0.15, staggerSec: 0.028, attackSec: 0.008, decaySec: 0.24, lpStart: 2200, pan: 0.08 },
        ],
        t0,
        2,
        effects,
      );
      return;
    }

    if (rarity === "SR") {
      if (!isNew) {
        // Duplicate SR: descending fifth A4 -> D4 (no ascending arpeggio)
        this.playChord(
          "impactTier12",
          [
            { freq: 440.0, wave: "triangle", gain: 0.14, staggerSec: 0, attackSec: 0.008, decaySec: 0.18, lpStart: 1200 },
            { freq: 293.66, wave: "triangle", gain: 0.14, staggerSec: 0.045, attackSec: 0.008, decaySec: 0.17, lpStart: 1200 },
          ],
          t0,
          2,
          effects,
        );
        return;
      }
      // NEW SR: Dmaj7 arpeggio (D4, F#4, A4, C#5 + 15% C#6 & upper crystalline shimmer -> Centroid >= 950 Hz)
      this.playChord(
        "impactTier12",
        [
          { freq: 293.66, wave: "triangle", gain: 0.16, staggerSec: 0, attackSec: 0.01, decaySec: 0.44, lpStart: 3600, pan: -0.15 },
          { freq: 369.99, wave: "triangle", gain: 0.15, staggerSec: 0.036, attackSec: 0.01, decaySec: 0.44, lpStart: 3800, pan: -0.05 },
          { freq: 440.0, wave: "triangle", gain: 0.16, staggerSec: 0.072, attackSec: 0.01, decaySec: 0.44, lpStart: 4200, pan: 0.05 },
          { freq: 554.37, wave: "triangle", gain: 0.17, staggerSec: 0.108, attackSec: 0.01, decaySec: 0.44, lpStart: 4500, pan: 0.15 },
          { freq: 1108.73, wave: "triangle", gain: 0.11, staggerSec: 0.09, attackSec: 0.01, decaySec: 0.38, lpStart: 5600, pan: 0.18 },
          { freq: 1479.98, wave: "sine", gain: 0.07, staggerSec: 0.115, attackSec: 0.01, decaySec: 0.34, lpStart: 6200, pan: -0.18 },
        ],
        t0,
        3,
        effects,
      );
      return;
    }

    // Tier 3-4 climax: duck Foil & UI buses by -6 dB
    const targetBus: AudioBusId = isNew ? "impactClimax" : "impactTier12";
    if (isNew) {
      this.duckBus("foil", t0, 0.45);
      this.duckBus("ui", t0, 0.45);
    }

    if (rarity === "SSR") {
      // Wide-voiced brass Dmaj9 (D3, A3, D4, F#4, C#5, E5)
      const st = compact ? 0.02 : 0.032;
      const dec = !isNew ? 0.48 : compact ? 0.54 : 0.72;
      const notes: ChordNoteSpec[] = [
        { freq: 146.83, wave: "sawtooth", gain: 0.17, staggerSec: 0, attackSec: 0.014, decaySec: dec, lpStart: 500, lpPeak: 2800, lpPeakAt: 0.045, lpEnd: 1400, pan: -0.25 },
        { freq: 220.0, wave: "sawtooth", gain: 0.15, staggerSec: st, attackSec: 0.014, decaySec: dec, lpStart: 500, lpPeak: 2800, lpPeakAt: 0.045, lpEnd: 1400, pan: -0.15 },
        { freq: 293.66, wave: "sawtooth", gain: 0.15, staggerSec: st * 2, attackSec: 0.014, decaySec: dec, lpStart: 500, lpPeak: 2800, lpPeakAt: 0.045, lpEnd: 1400, pan: -0.05 },
        { freq: 369.99, wave: "sawtooth", gain: 0.14, staggerSec: st * 3, attackSec: 0.014, decaySec: dec, lpStart: 500, lpPeak: 2800, lpPeakAt: 0.045, lpEnd: 1400, pan: 0.1 },
        { freq: 554.37, wave: "triangle", gain: 0.14, staggerSec: st * 4, attackSec: 0.014, decaySec: dec, lpStart: 3000, pan: 0.2 },
      ];
      if (isNew) {
        notes.push({
          freq: 659.26,
          wave: "triangle",
          gain: 0.13,
          staggerSec: st * 5,
          attackSec: 0.014,
          decaySec: dec,
          lpStart: 3200,
          pan: 0.3,
        });
      }
      this.playChord(targetBus, notes, t0, 4, effects);
      return;
    }

    // UR: Full-spectrum cathedral Dmaj9 (10 voices, intentionally omits D5 to avoid 0.27 CBW roughness)
    const st = compact ? 0.024 : 0.034;
    const dec = compact ? 1.05 : 1.25;
    const crownDec = isNew ? dec : 0.85;
    const urNotes: ChordNoteSpec[] = [
      { freq: 73.42, wave: "sine", gain: 0.22, staggerSec: 0, attackSec: 0.018, decaySec: dec, pan: 0 },
      { freq: 146.83, wave: "sawtooth", gain: 0.16, staggerSec: st, attackSec: 0.016, decaySec: dec, lpStart: 450, lpPeak: 3600, lpPeakAt: 0.055, lpEnd: 1600, pan: -0.4 },
      { freq: 220.0, wave: "sawtooth", gain: 0.14, staggerSec: st * 2, attackSec: 0.016, decaySec: dec, lpStart: 450, lpPeak: 3600, lpPeakAt: 0.055, lpEnd: 1600, pan: -0.28 },
      { freq: 293.66, wave: "sawtooth", gain: 0.14, staggerSec: st * 3, attackSec: 0.016, decaySec: dec, lpStart: 450, lpPeak: 3600, lpPeakAt: 0.055, lpEnd: 1600, pan: -0.15 },
      { freq: 369.99, wave: "sawtooth", gain: 0.13, staggerSec: st * 4, attackSec: 0.016, decaySec: dec, lpStart: 450, lpPeak: 3600, lpPeakAt: 0.055, lpEnd: 1600, pan: 0.12 },
      { freq: 440.0, wave: "sawtooth", gain: 0.13, staggerSec: st * 5, attackSec: 0.016, decaySec: dec, lpStart: 450, lpPeak: 3600, lpPeakAt: 0.055, lpEnd: 1600, pan: 0.24 },
      { freq: 554.37, wave: "triangle", gain: 0.13, staggerSec: st * 6, attackSec: 0.016, decaySec: dec, lpStart: 3600, pan: -0.32 },
      { freq: 659.26, wave: "triangle", gain: 0.12, staggerSec: st * 7, attackSec: 0.016, decaySec: dec, lpStart: 3800, pan: 0.35 },
      { freq: 880.0, wave: "sine", gain: 0.1, staggerSec: st * 8, attackSec: 0.016, decaySec: crownDec, lpStart: 4800, pan: -0.45 },
      { freq: 1174.66, wave: "sine", gain: 0.09, staggerSec: st * 9, attackSec: 0.016, decaySec: crownDec, lpStart: 4800, pan: 0.45 },
    ];
    this.playChord("impactClimax", urNotes, t0, 4, effects);
    // Duplicate UR: warm prism crystal bell A5 (+18ms) signaling 1 Prism recast credit
    if (!isNew) {
      this.playTone({
        bus: "impactClimax",
        wave: "sine",
        freqStart: 880,
        gainPeak: 0.12,
        attackSec: 0.008,
        decaySec: 0.55,
        startAt: t0 + 0.018,
        priority: 4,
        effects,
      });
    }
  }

  /** Batch low-rarity stack archive merge sound (for x5 / x10 non-highlight cards). */
  playBatchArchiveStack(effects?: EffectController): void {
    const t0 = this.scheduleAt(0, 1);
    this.playNoise({
      bus: "ui",
      color: "pink",
      lpFreq: 1100,
      bpFreqStart: 780,
      bpFreqEnd: 420,
      bpQ: 1.2,
      gainPeak: 0.158, // -16 dBFS
      attackSec: 0.012,
      decaySec: 0.145,
      startAt: t0,
      priority: 1,
      effects,
    });
  }
}
