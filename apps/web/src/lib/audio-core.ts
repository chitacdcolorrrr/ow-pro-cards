import type { Rarity } from "@ow-pro-cards/core";
import {
  EffectController,
  computeVisualTearProgress,
  type VoiceHandle,
  type VoicePriority,
} from "./audio-facade.js";

export type AudioBusId = "foil" | "ui" | "riser" | "impactTier12" | "impactClimax";
export type TimbreWaveId = "brass" | "glass" | "wood" | "choir" | "prism";

export {
  EffectController,
  computeVisualTearProgress,
  type VoiceHandle,
  type VoicePriority,
};

/** Deterministic mulberry32 PRNG (shared for noise pool, dual-band IR & micro-variation). */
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
const clampPan = (v: number): number =>
  Number.isFinite(v) ? Math.min(1, Math.max(-1, v)) : 0;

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

/** Hand-crafted harmonic spectra for bespoke zero-KB PeriodicWave timbres. */
const TIMBRE_SPECTRA: Record<TimbreWaveId, readonly number[]> = {
  // Orchestral French horn / warm brass
  brass: [0, 0.85, 1.0, 0.78, 0.62, 0.48, 0.32, 0.2, 0.12, 0.06, 0.03],
  // Celesta / crystal harp
  glass: [0, 1.0, 0.22, 0.48, 0.1, 0.28, 0.08, 0.16, 0.05, 0.09],
  // Rosewood marimba (strong fundamental + 4th partial)
  wood: [0, 1.0, 0.12, 0.06, 0.34, 0.04, 0.02, 0.05],
  // Velvet vocal-formant pad
  choir: [0, 1.0, 0.68, 0.52, 0.28, 0.38, 0.18, 0.09, 0.04],
  // Ethereal upper-harmonic shimmer halo
  prism: [0, 0.75, 0.55, 0.42, 0.35, 0.18, 0.3, 0.1, 0.22, 0.08, 0.14],
};

export interface OvertoneSpec {
  /** Frequency multiplier relative to fundamental (e.g. 0.5 = sub-octave, 2.0 = octave, 3.0 = 12th). */
  ratio: number;
  /** Relative linear gain vs main carrier (e.g. 0.25). */
  gain: number;
  wave?: OscillatorType;
  timbre?: TimbreWaveId;
  detuneCents?: number;
  /** Optional shorter decay multiplier (0.1..1.0) so upper partials decay naturally faster. */
  decayRatio?: number;
  /** Optional stereo pan override (e.g. 0 to keep sub-octave centered). */
  pan?: number;
}

export interface ToneParams {
  bus: AudioBusId;
  wave?: OscillatorType;
  /** Optional bespoke PeriodicWave timbre ("brass"|"glass"|"wood"|"choir"|"prism"). */
  timbre?: TimbreWaveId;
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
  /** Optional 3-point resonant filter peak (start -> peak @ filterPeakAtSec -> end). */
  filterFreqPeak?: number;
  filterPeakAtSec?: number;
  filterFreqEnd?: number;
  filterQ?: number;
  pan?: number;
  priority?: VoicePriority;
  effects?: EffectController;
  detuneCents?: number;
  // --- Composite Multi-Track Extensions (100% optional, rendered inside ONE VoiceHandle!) ---
  /** Stereo unison detune spread in cents (e.g. 6..12; collapsed to mono in reducedMotion). */
  unisonDetuneCents?: number;
  /** Number of unison carrier voices (2 or 3, default 2 when unisonDetuneCents > 0). */
  unisonVoices?: 2 | 3;
  /** Stereo width around `pan` for unison pair (default 0.24; locked 0 in reducedMotion). */
  stereoWidth?: number;
  /** Centered (-12 st) sub-octave sine companion ratio (pan=0, e.g. 0.3). */
  subGain?: number;
  /** Additional harmonic/sub partials summed into this single VoiceHandle. */
  overtones?: readonly OvertoneSpec[];
  /** 2-op native FM modulator frequency ratio (e.g. 2.0/3.0 bell/wood, 1.414/2.756 steel/glass, 3.5 harp). */
  fmRatio?: number;
  /** Peak FM modulation index (depthHz = fmIndex * freqStart). */
  fmIndex?: number;
  /** Peak FM modulation depth in Hz (overrides fmIndex when provided). */
  fmDepthHz?: number;
  /** Ending FM modulation depth ratio vs peak (default 0.06). */
  fmEndRatio?: number;
  /** FM modulation decay duration in sec (default min(0.14, decaySec * 0.45)). */
  fmDecaySec?: number;
  fmWave?: OscillatorType;
  /** Native AM shimmer LFO rate in Hz (e.g. 4..7 Hz). */
  amRateHz?: number;
  /** AM modulation depth fraction in [0, 0.45]. */
  amDepth?: number;
  /** Invert AM LFO phase by 180° for counter-phase stereo movement (e.g. UR M08). */
  amInvert?: boolean;
  /** Native pitch vibrato LFO rate in Hz (e.g. 16 Hz for M11 tremor). */
  vibratoRateHz?: number;
  /** Pitch vibrato depth in cents (e.g. 18..20). */
  vibratoDepthCents?: number;
  /** Optional synchronized breath/suckback dip (seconds offset from startAt). */
  dipAtSec?: number;
  /** Relative gain ratio at dip target (e.g. 0.25 = -12 dB, 0.002 = near-cut). */
  dipGainRatio?: number;
  /** Ramp duration into dip (default 0.015s). */
  dipRampSec?: number;
  /** Explicit send gain (0..1) to Stereo Early-Reflections Diffuser (ducked by M07). */
  earlyRefSend?: number;
  /** Explicit send gain (0..1) to Stereo Ping-Pong Shimmer/Air Delay (ducked by M07). */
  shimmerSend?: number;
  /** Route ultra-dry straight to bus dry target without reverb/ER sends (e.g. M01). */
  dryDirect?: boolean;
}

export interface UnisonToneParams extends Omit<ToneParams, "unisonDetuneCents"> {
  /** Stereo detune spread in cents across L/R unison oscillators (default 8). */
  unisonDetuneCents?: number;
}

export interface FmVoiceParams {
  bus: AudioBusId;
  freqStart: number;
  freqEnd?: number;
  freqDurSec?: number;
  carrierWave?: OscillatorType;
  timbre?: TimbreWaveId;
  modRatio: number;
  /** Peak FM index (depthHz = modIndex * freqStart). */
  modIndex: number;
  /** Peak FM depth in Hz (overrides modIndex if provided). */
  modDepthHz?: number;
  modEndRatio?: number;
  modDecaySec?: number;
  modWave?: OscillatorType;
  gainPeak: number;
  attackSec: number;
  decaySec: number;
  startAt?: number;
  filterType?: BiquadFilterType;
  filterFreqStart?: number;
  filterFreqPeak?: number;
  filterPeakAtSec?: number;
  filterFreqEnd?: number;
  filterQ?: number;
  pan?: number;
  detuneCents?: number;
  unisonDetuneCents?: number;
  stereoWidth?: number;
  subGain?: number;
  overtones?: readonly OvertoneSpec[];
  amRateHz?: number;
  amDepth?: number;
  amInvert?: boolean;
  vibratoRateHz?: number;
  vibratoDepthCents?: number;
  earlyRefSend?: number;
  shimmerSend?: number;
  dryDirect?: boolean;
  priority?: VoicePriority;
  effects?: EffectController;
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
  lpFreqEnd?: number;
  bpFreqStart?: number;
  /** Optional 3-point BP sweep midpoint (e.g. M16d kraft paper 900 -> 1550 -> 700 Hz). */
  bpFreqMid?: number;
  bpMidAtRatio?: number;
  bpFreqEnd?: number;
  bpQ?: number;
  /** Optional parallel 2nd resonant bandpass (e.g. M02 1.45*fc Q=6.5 titanium ring). */
  bp2FreqStart?: number;
  bp2FreqEnd?: number;
  bp2Q?: number;
  bp2Gain?: number;
  peakFreq?: number;
  peakGainDb?: number;
  peakQ?: number;
  pan?: number;
  /** Optional dynamic stereo pan end value (locked 0 in reducedMotion). */
  panEnd?: number;
  /** Dual-offset true stereo noise spread in [0, 0.85] (locked 0 in reducedMotion). */
  stereoSpread?: number;
  earlyRefSend?: number;
  shimmerSend?: number;
  dryDirect?: boolean;
  priority?: VoicePriority;
  effects?: EffectController;
}

export interface ModalModeSpec {
  freq: number;
  freqEnd?: number;
  gain: number;
  decaySec: number;
  wave?: OscillatorType;
  timbre?: TimbreWaveId;
  pan?: number;
  detuneCents?: number;
}

export interface ModalImpactNoiseSpec {
  color?: "white" | "pink" | "brown";
  hpFreq?: number;
  lpFreq?: number;
  bpFreqStart?: number;
  bpFreqEnd?: number;
  bpQ?: number;
  peakFreq?: number;
  peakGainDb?: number;
  gainPeak: number;
  attackSec?: number;
  decaySec: number;
  pan?: number;
  stereoSpread?: number;
}

export interface ModalBodyThudSpec {
  freqStart: number;
  freqEnd: number;
  freqDurSec?: number;
  wave?: OscillatorType;
  lpFreq?: number;
  gainPeak: number;
  attackSec?: number;
  decaySec: number;
  /** Optional 2nd harmonic punch ratio for mobile micro-speakers (e.g. 0.45). */
  secondHarmonicGain?: number;
  pan?: number;
}

export interface ModalClusterParams {
  bus: AudioBusId;
  partials: readonly ModalModeSpec[];
  attackSec: number;
  startAt?: number;
  hpFreq?: number;
  lpFreq?: number;
  /** Optional crisp impact noise transient bundled in the same VoiceHandle. */
  impactNoise?: ModalImpactNoiseSpec;
  /** Optional pitch-drop desk/sub body thud bundled in the same VoiceHandle. */
  bodyThud?: ModalBodyThudSpec;
  earlyRefSend?: number;
  shimmerSend?: number;
  dryDirect?: boolean;
  priority?: VoicePriority;
  effects?: EffectController;
}

export interface AirSwellParams {
  bus: AudioBusId;
  color?: "white" | "pink" | "brown";
  /** Concave exponential rise duration in sec (reverse-intake suck-in). */
  attackSec: number;
  /** Cut or velvet decay duration after peak in sec (e.g. 0.012 for razor cut, 0.35 for velvet halo). */
  decaySec: number;
  gainPeak: number;
  startAt?: number;
  hpFreq?: number;
  lpFreqStart?: number;
  lpFreqEnd?: number;
  bpFreqStart: number;
  bpFreqEnd: number;
  bpQ?: number;
  /** Optional secondary high air band swept in parallel (e.g. 2.4 -> 5.0 kHz). */
  highBandStart?: number;
  highBandEnd?: number;
  highBandQ?: number;
  highBandGain?: number;
  stereoSpread?: number;
  /** Use true concave exponential intake curve during attackSec (default true). */
  concaveRise?: boolean;
  /** Hard vacuum target floor on cutoff (default 0.0003 for razor silence cut). */
  cutFloor?: number;
  earlyRefSend?: number;
  shimmerSend?: number;
  priority?: VoicePriority;
  effects?: EffectController;
}

export interface FoleyNoiseLayer {
  color: "white" | "pink" | "brown";
  offsetDelaySec?: number;
  gainPeak: number;
  attackSec: number;
  decaySec: number;
  hpFreq?: number;
  lpFreq?: number;
  lpFreqEnd?: number;
  bpFreqStart?: number;
  bpFreqMid?: number;
  bpMidAtRatio?: number;
  bpFreqEnd?: number;
  bpQ?: number;
  peakFreq?: number;
  peakGainDb?: number;
  peakQ?: number;
  pan?: number;
  panEnd?: number;
  stereoSpread?: number;
}

export interface FoleyBodyLayer {
  offsetDelaySec?: number;
  wave?: OscillatorType;
  timbre?: TimbreWaveId;
  freqStart: number;
  freqEnd?: number;
  freqDurSec?: number;
  lpFreq?: number;
  gainPeak: number;
  attackSec: number;
  decaySec: number;
  pan?: number;
}

export interface FoleyStackParams {
  bus: AudioBusId;
  noiseLayers: readonly FoleyNoiseLayer[];
  bodyLayers?: readonly FoleyBodyLayer[];
  startAt?: number;
  earlyRefSend?: number;
  shimmerSend?: number;
  dryDirect?: boolean;
  priority?: VoicePriority;
  effects?: EffectController;
}

export interface ChordNoteSpec {
  freq: number;
  wave: OscillatorType;
  timbre?: TimbreWaveId;
  gain: number;
  staggerSec: number;
  attackSec: number;
  decaySec: number;
  lpStart?: number;
  lpPeak?: number;
  lpPeakAt?: number;
  lpEnd?: number;
  filterQ?: number;
  pan?: number;
  unisonDetuneCents?: number;
  unisonCents?: number;
  unisonVoices?: 2 | 3;
  stereoWidth?: number;
  subGain?: number;
  overtones?: readonly OvertoneSpec[];
  fmRatio?: number;
  fmIndex?: number;
  fmDepthHz?: number;
  fmDecaySec?: number;
  amRateHz?: number;
  amDepth?: number;
  amInvert?: boolean;
  vibratoRateHz?: number;
  vibratoDepthCents?: number;
  dipAtSec?: number;
  dipGainRatio?: number;
  dipRampSec?: number;
  earlyRefSend?: number;
  shimmerSend?: number;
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
 * SafeAudioEngine v2.1 (Direction 3 LOCKED v1.0 + AAA Multi-Track Spatial Architecture):
 * - 100% pure native Web Audio nodes (0 AudioWorklet, 0 ScriptProcessorNode, 0 external files, hard CSP compliant)
 * - 5 bespoke zero-KB PeriodicWave timbres (brass / glass / wood / choir / prism) + missing-fundamental heartbeatWave
 * - 5 sub-buses + 3 parallel spatial aux returns (Dual-Band Late Convolver + Stereo Early-Reflections Diffuser +
 *   Stereo Ping-Pong Shimmer/Air Delay) ALL routed through shared post-wet ReverbReturnDuck for >=40 dB M07 vacuum
 * - Master chain: 30Hz HPF -> DynamicsCompressor (-12dB/3.5:1) -> 1025-pt C1 WaveShaper (-1.00 dBFS) -> MasterGain (v^1.8)
 * - Multi-source composite VoiceHandles keeping activeVoices <= MAX_VOICES (16) while rendering rich 4–6 track cues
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
  private earlyRefSendBus: GainNode | null = null;
  private shimmerSendBus: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbReturnDuck: GainNode | null = null;
  private climaxBypassConnected = true;

  private whiteBuf: AudioBuffer | null = null;
  private pinkBuf: AudioBuffer | null = null;
  private brownBuf: AudioBuffer | null = null;
  private heartbeatWave: PeriodicWave | null = null;
  private timbreWaves: Partial<Record<TimbreWaveId, PeriodicWave>> = {};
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

  // Seg-2 continuous multi-track tear tension bed (noise + taut membrane harmonic + stereo focus)
  private tensionSrc: AudioBufferSourceNode | null = null;
  private tensionFilter: BiquadFilterNode | null = null;
  private tensionGain: GainNode | null = null;
  private tensionOsc: OscillatorNode | null = null;
  private tensionOscFilter: BiquadFilterNode | null = null;
  private tensionOscGain: GainNode | null = null;
  private tensionPanner: StereoPannerNode | null = null;

  private opts: EngineOptions;
  private visibilityListener: (() => void) | null = null;
  private audioSessionUpgraded = false;
  private _isIosLike = false;

  constructor(opts: EngineOptions = {}) {
    this.opts = opts;
    if (typeof navigator !== "undefined") {
      this._isIosLike = /iPad|iPhone|iPod/.test(navigator.userAgent ?? "");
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

  get isIosLike(): boolean {
    return this._isIosLike;
  }

  get isIos(): boolean {
    return this._isIosLike;
  }

  /** Near-field transient boost multiplier on iOS devices without Android haptics (Dir3 A3-A). */
  iosNearFieldScale(boostDb = 1.5): number {
    return this._isIosLike ? Math.pow(10, boostDb / 20) : 1.0;
  }

  /** Retrieve a bespoke zero-KB PeriodicWave timbre (built once at AudioContext init). */
  getTimbreWave(id: TimbreWaveId): PeriodicWave | null {
    this.ensureContext();
    return this.timbreWaves[id] ?? null;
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

  /** Unlock audio graph on first user gesture (noise pool & timbres sync <0.5ms; IR deferred 1 microtask). */
  unlock(): void {
    this.ensureContext();
  }

  private maxSafeFreq(ctx: BaseAudioContext): number {
    return Math.min(20000, (ctx.sampleRate || 48000) * 0.46);
  }

  private clampFreq(ctx: BaseAudioContext, hz: number, minHz = 20): number {
    const safe = Number.isFinite(hz) ? hz : minHz;
    return Math.min(this.maxSafeFreq(ctx), Math.max(minHz, safe));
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

  /** Build bespoke zero-KB PeriodicWave timbres + Dir3 missing-fundamental heartbeatWave. */
  private buildPeriodicWaves(ctx: BaseAudioContext): void {
    if (typeof ctx.createPeriodicWave !== "function") return;
    this.heartbeatWave = ctx.createPeriodicWave(
      new Float32Array(5),
      new Float32Array([0, 1.0, 0.42, 0.24, 0.1]),
      { disableNormalization: false },
    );
    const waves: Partial<Record<TimbreWaveId, PeriodicWave>> = {};
    for (const key of Object.keys(TIMBRE_SPECTRA) as TimbreWaveId[]) {
      const imag = TIMBRE_SPECTRA[key];
      waves[key] = ctx.createPeriodicWave(
        new Float32Array(imag.length),
        new Float32Array(imag),
        { disableNormalization: false },
      );
    }
    this.timbreWaves = waves;
  }

  /** Build Aux 2 (Stereo Early-Reflections Diffuser) & Aux 3 (Stereo Ping-Pong Shimmer/Air Delay). */
  private buildSpatialAuxBuses(
    ctx: BaseAudioContext,
    reverbSendBus: GainNode,
    reverbReturnDuck: GainNode,
  ): { earlyRefSendBus: GainNode; shimmerSendBus: GainNode } {
    const hasDelay = typeof ctx.createDelay === "function";
    const hasPanner = typeof ctx.createStereoPanner === "function";

    // --- Aux 2: Stereo Early-Reflections Diffuser (4 coprime asymmetric L/R taps -> reverbReturnDuck) ---
    const earlyRefSendBus = ctx.createGain();
    earlyRefSendBus.gain.value = 1.0;

    const erHpf = ctx.createBiquadFilter();
    erHpf.type = "highpass";
    erHpf.frequency.value = 280;
    erHpf.Q.value = 0.707;

    const erLpf = ctx.createBiquadFilter();
    erLpf.type = "lowpass";
    erLpf.frequency.value = 4800;
    erLpf.Q.value = 0.707;

    const erReturn = ctx.createGain();
    erReturn.gain.value = hasDelay ? 0.34 : 0.08;

    earlyRefSendBus.connect(erHpf);
    if (hasDelay) {
      const taps: ReadonlyArray<readonly [number, number, number]> = [
        [0.011, 0.55, -0.78],
        [0.017, 0.5, 0.78],
        [0.029, 0.32, -0.78],
        [0.037, 0.28, 0.78],
      ];
      for (const [delaySec, gainVal, panVal] of taps) {
        const d = ctx.createDelay(0.08);
        d.delayTime.value = delaySec;
        const g = ctx.createGain();
        g.gain.value = gainVal;
        erHpf.connect(d);
        d.connect(g);
        if (hasPanner) {
          const p = ctx.createStereoPanner();
          p.pan.value = panVal;
          g.connect(p);
          p.connect(erLpf);
        } else {
          g.connect(erLpf);
        }
      }
    } else {
      erHpf.connect(erLpf);
    }
    erLpf.connect(erReturn);
    erReturn.connect(reverbReturnDuck);

    // --- Aux 3: High-Tier Stereo Ping-Pong Shimmer/Air Delay (explicit per-voice send -> reverbReturnDuck) ---
    const shimmerSendBus = ctx.createGain();
    shimmerSendBus.gain.value = 1.0;

    const shimHpf = ctx.createBiquadFilter();
    shimHpf.type = "highpass";
    shimHpf.frequency.value = 1100;
    shimHpf.Q.value = 0.707;

    const shimReturn = ctx.createGain();
    shimReturn.gain.value = hasDelay ? 0.46 : 0.14;

    shimmerSendBus.connect(shimHpf);
    if (hasDelay) {
      const delayL = ctx.createDelay(0.35);
      delayL.delayTime.value = 0.113;
      const delayR = ctx.createDelay(0.35);
      delayR.delayTime.value = 0.167;

      const dampL = ctx.createBiquadFilter();
      dampL.type = "lowpass";
      dampL.frequency.value = 4600;
      const dampR = ctx.createBiquadFilter();
      dampR.type = "lowpass";
      dampR.frequency.value = 4600;

      const fbL = ctx.createGain();
      fbL.gain.value = 0.34;
      const fbR = ctx.createGain();
      fbR.gain.value = 0.34;

      // Feed stereo-offset coprime ping-pong network (0.34^2 = 0.116 << 1, unconditionally stable)
      shimHpf.connect(delayL);
      const rIn = ctx.createGain();
      rIn.gain.value = 0.72;
      shimHpf.connect(rIn);
      rIn.connect(delayR);

      delayL.connect(dampL);
      delayR.connect(dampR);

      // Cross-coupled ping-pong feedback
      dampL.connect(fbL);
      fbL.connect(delayR);
      dampR.connect(fbR);
      fbR.connect(delayL);

      if (hasPanner) {
        const panL = ctx.createStereoPanner();
        panL.pan.value = -0.68;
        const panR = ctx.createStereoPanner();
        panR.pan.value = 0.68;
        dampL.connect(panL);
        dampR.connect(panR);
        panL.connect(shimReturn);
        panR.connect(shimReturn);
      } else {
        dampL.connect(shimReturn);
        dampR.connect(shimReturn);
      }

      // Subtle shimmer bloom into late dual-band convolver (still upstream of reverbReturnDuck!)
      const shimToRev = ctx.createGain();
      shimToRev.gain.value = 0.18;
      shimReturn.connect(shimToRev);
      shimToRev.connect(reverbSendBus);
    } else {
      const shimLpf = ctx.createBiquadFilter();
      shimLpf.type = "lowpass";
      shimLpf.frequency.value = 4600;
      shimHpf.connect(shimLpf);
      shimLpf.connect(shimReturn);
    }
    shimReturn.connect(reverbReturnDuck);

    return { earlyRefSendBus, shimmerSendBus };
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

        // Fatigue shelf (4 kHz, 0 <-> -3.0 dB; unique highshelf in graph) + Foil/UI trim (-1.5 dB)
        const fatigueFilter = ctx.createBiquadFilter();
        fatigueFilter.type = "highshelf";
        fatigueFilter.frequency.value = 4000;
        fatigueFilter.gain.value = this.fatigueSofteningActive ? -3.0 : 0;
        fatigueFilter.connect(masterSum);

        const foilUiTrim = ctx.createGain();
        foilUiTrim.gain.value = this.fatigueSofteningActive ? 0.841 : 1.0;
        foilUiTrim.connect(fatigueFilter);

        // Shared post-wet ReverbReturnDuck (silences Late Reverb + Early-Reflections + Shimmer during M07!)
        const reverbReturnDuck = ctx.createGain();
        reverbReturnDuck.gain.value = 1.0;
        reverbReturnDuck.connect(masterSum);

        // Aux 1: Parallel Dual-Band Late Reverb (normalize=false, RT60 1.15s/0.55s)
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

        reverbSendBus.connect(wetHpf);
        wetHpf.connect(convolver);
        convolver.connect(wetLpf);
        wetLpf.connect(reverbReturnDuck);

        // Aux 2 (Early-Reflections) & Aux 3 (Ping-Pong Shimmer/Air Delay)
        const { earlyRefSendBus, shimmerSendBus } = this.buildSpatialAuxBuses(
          ctx,
          reverbSendBus,
          reverbReturnDuck,
        );

        // Sub-buses with parallel Reverb + Early-Reflections sends (zero auto-shimmer so M06 stays dry!)
        const makeBus = (
          gainVal: number,
          dryTarget: AudioNode,
          reverbSendVal: number,
          earlyRefSendVal: number,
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
          if (earlyRefSendVal > 0) {
            const erSend = ctx!.createGain();
            erSend.gain.value = earlyRefSendVal;
            b.connect(erSend);
            erSend.connect(earlyRefSendBus);
          }
          return b;
        };

        this.foilBus = makeBus(0.55, foilUiTrim, 0.03, 0.05);
        this.uiBus = makeBus(0.45, foilUiTrim, 0.05, 0.04);
        this.riserBus = makeBus(0.5, fatigueFilter, 0.18, 0.16);
        this.impactTier12Bus = makeBus(0.85, fatigueFilter, 0.16, 0.22);
        this.impactClimaxBus = makeBus(
          0.85,
          this.smartSuspenseProtect ? masterSum : fatigueFilter,
          0.3,
          0.28,
        );
        this.climaxBypassConnected = this.smartSuspenseProtect;

        this.ctx = ctx;
        this.masterSum = masterSum;
        this.masterGain = masterGain;
        this.fatigueFilter = fatigueFilter;
        this.foilUiTrim = foilUiTrim;
        this.reverbSendBus = reverbSendBus;
        this.earlyRefSendBus = earlyRefSendBus;
        this.shimmerSendBus = shimmerSendBus;
        this.reverbConvolver = convolver;
        this.reverbReturnDuck = reverbReturnDuck;

        // Deterministic noise pool (<0.5ms sync) & bespoke PeriodicWaves + heartbeatWave
        this.buildNoisePool(ctx);
        this.buildPeriodicWaves(ctx);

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
    this.masterSum = null;
    this.masterGain = null;
    this.fatigueFilter = null;
    this.foilUiTrim = null;
    this.foilBus = null;
    this.uiBus = null;
    this.riserBus = null;
    this.impactTier12Bus = null;
    this.impactClimaxBus = null;
    this.reverbSendBus = null;
    this.earlyRefSendBus = null;
    this.shimmerSendBus = null;
    this.reverbConvolver = null;
    this.reverbReturnDuck = null;
    this.timbreWaves = {};
    this.heartbeatWave = null;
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

  /** Route a finished voice output node to target bus (or dryDirect) + optional per-voice ER/Shimmer aux sends. */
  private connectVoiceOutputs(
    ctx: BaseAudioContext,
    bus: AudioBusId,
    tail: AudioNode,
    nodes: AudioNode[],
    opts: { earlyRefSend?: number; shimmerSend?: number; dryDirect?: boolean },
  ): boolean {
    if (opts.dryDirect) {
      const dryTarget =
        bus === "foil" || bus === "ui"
          ? this.foilUiTrim
          : bus === "impactClimax" && this.smartSuspenseProtect
            ? this.masterSum
            : this.fatigueFilter;
      if (!dryTarget) return false;
      const busTrim =
        bus === "foil"
          ? 0.55
          : bus === "ui"
            ? 0.45
            : bus === "riser"
              ? 0.5
              : 0.85;
      const g = ctx.createGain();
      g.gain.value = busTrim;
      tail.connect(g);
      g.connect(dryTarget);
      nodes.push(g);
    } else {
      const targetBus = this.getBusNode(bus);
      if (!targetBus) return false;
      tail.connect(targetBus);
    }

    if (
      !opts.dryDirect &&
      opts.earlyRefSend &&
      opts.earlyRefSend > 0 &&
      this.earlyRefSendBus
    ) {
      const er = ctx.createGain();
      er.gain.value = Math.min(1, opts.earlyRefSend);
      tail.connect(er);
      er.connect(this.earlyRefSendBus);
      nodes.push(er);
    }
    if (
      !opts.dryDirect &&
      opts.shimmerSend &&
      opts.shimmerSend > 0 &&
      this.shimmerSendBus
    ) {
      const sh = ctx.createGain();
      sh.gain.value = Math.min(1, opts.shimmerSend);
      tail.connect(sh);
      sh.connect(this.shimmerSendBus);
      nodes.push(sh);
    }
    return true;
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
        : this._isIosLike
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

  /**
   * Priority-aware composite voice allocator enforcing hard MAX_VOICES = 16 ceiling (A-F6).
   * Tracks ALL sources via remaining-source countdown so short FM/transient sources never
   * disconnect long harmonic tails prematurely, and guarantees 100% node disconnect on end/abort.
   */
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
    if (sources.length > 0) {
      let remaining = sources.length;
      const onEnded = () => {
        remaining -= 1;
        if (remaining <= 0) handle.cleanup();
      };
      for (const s of sources) {
        s.onended = onEnded;
      }
    }
    effects?.trackVoice(handle);
    return handle;
  }

  /** Duck shared post-wet return gain (Late Convolver + Early-Reflections + Shimmer) for true >=40 dB M07 vacuum. */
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

  private applyOscWaveform(
    osc: OscillatorNode,
    periodicWave?: PeriodicWave,
    timbre?: TimbreWaveId,
    wave: OscillatorType = "triangle",
  ): void {
    const pw = periodicWave ?? (timbre ? this.timbreWaves[timbre] : undefined);
    if (pw) {
      osc.setPeriodicWave(pw);
    } else {
      osc.type = wave;
    }
  }

  /**
   * Primitive 1: Click-free multi-track tonal synthesizer (attack >= 3ms, 0 exp-to-0, full disconnect).
   * Single-oscillator fast path when composite options are omitted (preserves exact Gate C4 heartbeat!).
   * Supports stereo unison pairs/triplets, centered sub-octave, harmonic overtones, 2-op FM transients,
   * 3-stage resonant filter bloom, AM/vibrato LFOs, breath-cut dips, and ER/Shimmer aux sends —
   * all packed inside ONE logical VoiceHandle to respect MAX_VOICES = 16!
   */
  playTone(p: ToneParams): VoiceHandle | null {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return null;

      const t0 = p.startAt ?? this.scheduleAt(0, 1);
      const attack = Math.max(MIN_ATTACK_SEC, p.attackSec);
      const decay = Math.max(0.012, p.decaySec);
      const peak = clampPos(p.gainPeak);
      const stopTime = t0 + attack + decay + 0.014;
      const baseFreq = this.clampFreq(ctx, p.freqStart);
      const hasFreqRamp = p.freqEnd !== undefined && p.freqEnd !== p.freqStart;
      const endFreq = hasFreqRamp ? this.clampFreq(ctx, p.freqEnd!) : baseFreq;
      const freqDur = Math.max(0.01, p.freqDurSec ?? decay);
      const baseDetune = p.detuneCents ?? 0;
      const basePan = this.reducedMotion ? 0 : clampPan(p.pan ?? 0);
      const hasPanner = typeof ctx.createStereoPanner === "function";

      const useUnison =
        !this.reducedMotion &&
        typeof p.unisonDetuneCents === "number" &&
        p.unisonDetuneCents > 0;
      const hasComposites =
        useUnison ||
        Boolean(p.subGain && p.subGain > 0) ||
        Boolean(p.overtones && p.overtones.length > 0);

      const sources: AudioScheduledSourceNode[] = [];
      const nodes: AudioNode[] = [];
      const carrierOscs: OscillatorNode[] = [];
      const pendingOscStarts: Array<{ osc: OscillatorNode; stopAt: number }> = [];

      let sumNode: AudioNode;
      if (hasComposites) {
        const mixer = ctx.createGain();
        mixer.gain.value = 1.0;
        nodes.push(mixer);
        sumNode = mixer;
      } else {
        sumNode = null as unknown as AudioNode;
      }

      const spawnCarrier = (
        freqS: number,
        freqE: number,
        detune: number,
        scale: number,
        panVal: number,
        pw?: PeriodicWave,
        timbre?: TimbreWaveId,
        wave?: OscillatorType,
        attachToMix = hasComposites,
        subDecayRatio?: number,
      ): OscillatorNode => {
        const osc = ctx.createOscillator();
        this.applyOscWaveform(osc, pw, timbre, wave ?? "triangle");
        osc.frequency.setValueAtTime(freqS, t0);
        if (freqE !== freqS) {
          osc.frequency.exponentialRampToValueAtTime(freqE, t0 + freqDur);
        }
        if (detune !== 0) {
          osc.detune.setValueAtTime(detune, t0);
        }
        sources.push(osc);
        nodes.push(osc);

        const oscStopAt =
          subDecayRatio !== undefined && subDecayRatio < 0.99
            ? Math.min(stopTime, t0 + attack + Math.max(0.015, decay * Math.max(0.1, subDecayRatio)) + 0.014)
            : stopTime;
        pendingOscStarts.push({ osc, stopAt: oscStopAt });

        if (!attachToMix) {
          return osc;
        }
        let branch: AudioNode = osc;
        if (subDecayRatio !== undefined && subDecayRatio < 0.99) {
          const og = ctx.createGain();
          const subDec = Math.max(0.015, decay * Math.max(0.1, subDecayRatio));
          og.gain.setValueAtTime(EXP_FLOOR, t0);
          og.gain.linearRampToValueAtTime(clampPos(scale), t0 + attack);
          og.gain.exponentialRampToValueAtTime(EXP_FLOOR, t0 + attack + subDec);
          branch.connect(og);
          branch = og;
          nodes.push(og);
        } else if (scale !== 1.0) {
          const og = ctx.createGain();
          og.gain.value = scale;
          branch.connect(og);
          branch = og;
          nodes.push(og);
        }
        if (!this.reducedMotion && hasPanner && Math.abs(panVal) > 0.01) {
          const pn = ctx.createStereoPanner();
          pn.pan.setValueAtTime(clampPan(panVal), t0);
          branch.connect(pn);
          branch = pn;
          nodes.push(pn);
        }
        branch.connect(sumNode);
        return osc;
      };

      // 1. Primary carrier(s): single or stereo unison pair/triplet
      if (useUnison) {
        const spreadCents = p.unisonDetuneCents!;
        const width = p.stereoWidth ?? 0.24;
        if (p.unisonVoices === 3) {
          carrierOscs.push(
            spawnCarrier(baseFreq, endFreq, baseDetune, 0.52, basePan, p.periodicWave, p.timbre, p.wave),
            spawnCarrier(
              baseFreq,
              endFreq,
              baseDetune - spreadCents,
              0.5,
              basePan - width,
              p.periodicWave,
              p.timbre,
              p.wave,
            ),
            spawnCarrier(
              baseFreq,
              endFreq,
              baseDetune + spreadCents,
              0.5,
              basePan + width,
              p.periodicWave,
              p.timbre,
              p.wave,
            ),
          );
        } else {
          const half = spreadCents * 0.5;
          carrierOscs.push(
            spawnCarrier(
              baseFreq,
              endFreq,
              baseDetune - half,
              0.72,
              basePan - width,
              p.periodicWave,
              p.timbre,
              p.wave,
            ),
            spawnCarrier(
              baseFreq,
              endFreq,
              baseDetune + half,
              0.72,
              basePan + width,
              p.periodicWave,
              p.timbre,
              p.wave,
            ),
          );
        }
      } else {
        const mainOsc = spawnCarrier(
          baseFreq,
          endFreq,
          baseDetune,
          1.0,
          0,
          p.periodicWave,
          p.timbre,
          p.wave,
          hasComposites,
        );
        carrierOscs.push(mainOsc);
        if (!hasComposites) {
          sumNode = mainOsc;
        }
      }

      // 2. Centered sub-octave foundation (-12 st, pan = 0)
      if (p.subGain && p.subGain > 0) {
        const subStart = this.clampFreq(ctx, baseFreq * 0.5, 28);
        const subEnd = this.clampFreq(ctx, endFreq * 0.5, 28);
        spawnCarrier(subStart, subEnd, baseDetune, p.subGain, 0, undefined, undefined, "sine");
      }

      // 3. Harmonic / inharmonic overtone companions
      if (p.overtones && p.overtones.length > 0) {
        for (const ov of p.overtones) {
          const ovStart = this.clampFreq(ctx, baseFreq * ov.ratio);
          const ovEnd = this.clampFreq(ctx, endFreq * ov.ratio);
          const ovPan = ov.pan !== undefined ? ov.pan : basePan;
          spawnCarrier(
            ovStart,
            ovEnd,
            baseDetune + (ov.detuneCents ?? 0),
            ov.gain,
            ovPan,
            undefined,
            ov.timbre,
            ov.wave ?? "sine",
            true,
            ov.decayRatio,
          );
        }
      }

      // 4. Native 2-op FM synthesis (modOsc -> decaying modGain -> carrier.frequency; G5 click-free!)
      const rawFmDepth =
        p.fmDepthHz ?? (p.fmIndex && p.fmIndex > 0 ? p.fmIndex * baseFreq : 0);
      if (p.fmRatio && p.fmRatio > 0 && rawFmDepth > 0) {
        const modOsc = ctx.createOscillator();
        modOsc.type = p.fmWave ?? "sine";
        const modStart = this.clampFreq(ctx, baseFreq * p.fmRatio);
        const modEnd = this.clampFreq(ctx, endFreq * p.fmRatio);
        modOsc.frequency.setValueAtTime(modStart, t0);
        if (modEnd !== modStart) {
          modOsc.frequency.exponentialRampToValueAtTime(modEnd, t0 + freqDur);
        }

        const modGain = ctx.createGain();
        const fmAtk = Math.max(MIN_ATTACK_SEC, Math.min(attack, 0.006));
        const fmDec = Math.max(0.015, p.fmDecaySec ?? Math.min(0.14, decay * 0.45));
        const safeDepth = Math.min(12000, Math.max(1, rawFmDepth));
        const safeEnd = Math.max(EXP_FLOOR, safeDepth * (p.fmEndRatio ?? 0.06));
        modGain.gain.setValueAtTime(EXP_FLOOR, t0);
        modGain.gain.linearRampToValueAtTime(safeDepth, t0 + fmAtk);
        modGain.gain.exponentialRampToValueAtTime(safeEnd, t0 + fmAtk + fmDec);

        modOsc.connect(modGain);
        for (const cOsc of carrierOscs) {
          modGain.connect(cOsc.frequency);
        }
        sources.push(modOsc);
        nodes.push(modOsc, modGain);
        modOsc.start(t0);
        modOsc.stop(Math.min(stopTime, t0 + fmAtk + fmDec + 0.02));
      }

      // 5. Pitch vibrato LFO (e.g. M11 16Hz ±18..20c tremor)
      if (
        !this.reducedMotion &&
        p.vibratoRateHz &&
        p.vibratoRateHz > 0 &&
        p.vibratoDepthCents &&
        p.vibratoDepthCents > 0
      ) {
        const vibOsc = ctx.createOscillator();
        vibOsc.type = "sine";
        vibOsc.frequency.setValueAtTime(p.vibratoRateHz, t0);
        const vibGain = ctx.createGain();
        vibGain.gain.value = p.vibratoDepthCents;
        vibOsc.connect(vibGain);
        for (const cOsc of carrierOscs) {
          vibGain.connect(cOsc.detune);
        }
        sources.push(vibOsc);
        nodes.push(vibOsc, vibGain);
        vibOsc.start(t0);
        vibOsc.stop(stopTime);
      }

      // 6. Filter stage (supports 2-point OR 3-point resonant brass/choir bloom!)
      let tail: AudioNode = sumNode;
      if (p.filterType && p.filterFreqStart) {
        const flt = ctx.createBiquadFilter();
        flt.type = p.filterType;
        const fStart = this.clampFreq(ctx, p.filterFreqStart, 30);
        flt.frequency.setValueAtTime(fStart, t0);
        if (p.filterFreqPeak && p.filterPeakAtSec && p.filterPeakAtSec > 0) {
          flt.frequency.exponentialRampToValueAtTime(
            this.clampFreq(ctx, p.filterFreqPeak, 30),
            t0 + p.filterPeakAtSec,
          );
        }
        if (p.filterFreqEnd && (p.filterFreqEnd !== p.filterFreqStart || Boolean(p.filterFreqPeak))) {
          flt.frequency.exponentialRampToValueAtTime(
            this.clampFreq(ctx, p.filterFreqEnd, 30),
            t0 + attack + decay,
          );
        }
        if (p.filterQ) flt.Q.value = p.filterQ;
        tail.connect(flt);
        tail = flt;
        nodes.push(flt);
      }

      // 7. Optional AM shimmer LFO stage (click-free, optional 180° counter-phase for UR M08!)
      if (
        !this.reducedMotion &&
        p.amRateHz &&
        p.amRateHz > 0 &&
        p.amDepth &&
        p.amDepth > 0
      ) {
        const safeDepth = Math.min(0.45, Math.max(0.01, p.amDepth));
        const amStage = ctx.createGain();
        amStage.gain.value = 1 - safeDepth * 0.5;
        const amOsc = ctx.createOscillator();
        amOsc.type = "sine";
        amOsc.frequency.setValueAtTime(p.amRateHz, t0);
        const amGain = ctx.createGain();
        amGain.gain.value = (p.amInvert ? -1 : 1) * (safeDepth * 0.5);
        amOsc.connect(amGain);
        amGain.connect(amStage.gain);
        tail.connect(amStage);
        tail = amStage;
        sources.push(amOsc);
        nodes.push(amStage, amOsc, amGain);
        amOsc.start(t0);
        amOsc.stop(stopTime);
      }

      // 8. Master click-free voice envelope (always >= MIN_ATTACK_SEC, never exp-to-0)
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(EXP_FLOOR, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + attack);
      if (
        p.dipAtSec !== undefined &&
        p.dipAtSec > attack &&
        p.dipAtSec < attack + decay
      ) {
        const dipT = t0 + p.dipAtSec;
        const dipRamp = Math.max(0.008, p.dipRampSec ?? 0.015);
        const dipVal = clampPos(peak * (p.dipGainRatio ?? 0.25));
        gain.gain.setValueAtTime(peak, Math.max(t0 + attack + 0.001, dipT - dipRamp));
        gain.gain.exponentialRampToValueAtTime(dipVal, dipT);
        gain.gain.exponentialRampToValueAtTime(EXP_FLOOR, t0 + attack + decay);
      } else {
        gain.gain.exponentialRampToValueAtTime(EXP_FLOOR, t0 + attack + decay);
      }
      tail.connect(gain);
      tail = gain;
      nodes.push(gain);

      // 9. Voice panner (when not already stereo-spread by unison)
      if (!useUnison && !this.reducedMotion && Math.abs(basePan) > 0.01 && hasPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(basePan, t0);
        tail.connect(panner);
        tail = panner;
        nodes.push(panner);
      }

      if (
        !this.connectVoiceOutputs(ctx, p.bus, tail, nodes, {
          earlyRefSend: p.earlyRefSend,
          shimmerSend: p.shimmerSend,
          dryDirect: p.dryDirect,
        })
      ) {
        return null;
      }

      const handle = this.allocateVoice(p.priority ?? 2, gain, sources, nodes, p.effects);
      for (const item of pendingOscStarts) {
        item.osc.start(t0);
        item.osc.stop(item.stopAt);
      }
      return handle;
    } catch {
      return null;
    }
  }

  /** Composite Helper 1: Stereo-detuned unison oscillator ensemble with optional sub, bloom filter & shimmer. */
  playUnisonTone(p: UnisonToneParams): VoiceHandle | null {
    return this.playTone({
      ...p,
      unisonDetuneCents: p.unisonDetuneCents ?? 8,
      stereoWidth: p.stereoWidth ?? 0.28,
    });
  }

  /** Composite Helper 2: 2-op native FM celesta / bell / glass / metallic voice in 1 VoiceHandle. */
  playFmVoice(p: FmVoiceParams): VoiceHandle | null {
    return this.playTone({
      bus: p.bus,
      wave: p.carrierWave ?? "sine",
      timbre: p.timbre,
      freqStart: p.freqStart,
      freqEnd: p.freqEnd,
      freqDurSec: p.freqDurSec,
      gainPeak: p.gainPeak,
      attackSec: p.attackSec,
      decaySec: p.decaySec,
      startAt: p.startAt,
      filterType: p.filterType ?? (p.filterFreqStart ? "lowpass" : undefined),
      filterFreqStart: p.filterFreqStart,
      filterFreqPeak: p.filterFreqPeak,
      filterPeakAtSec: p.filterPeakAtSec,
      filterFreqEnd: p.filterFreqEnd,
      filterQ: p.filterQ,
      pan: p.pan,
      detuneCents: p.detuneCents,
      unisonDetuneCents: p.unisonDetuneCents,
      stereoWidth: p.stereoWidth,
      subGain: p.subGain,
      overtones: p.overtones,
      fmRatio: p.modRatio,
      fmIndex: p.modIndex,
      fmDepthHz: p.modDepthHz,
      fmEndRatio: p.modEndRatio,
      fmDecaySec: p.modDecaySec,
      fmWave: p.modWave ?? "sine",
      amRateHz: p.amRateHz,
      amDepth: p.amDepth,
      amInvert: p.amInvert,
      vibratoRateHz: p.vibratoRateHz,
      vibratoDepthCents: p.vibratoDepthCents,
      earlyRefSend: p.earlyRefSend,
      shimmerSend: p.shimmerSend,
      dryDirect: p.dryDirect,
      priority: p.priority,
      effects: p.effects,
    });
  }

  /**
   * Composite Helper 3: Parallel inharmonic/harmonic modal resonator cluster + optional impact noise
   * + optional pitch-drop body thud — all rendered inside ONE VoiceHandle!
   * Ideal for M11 crystal shatter, M13 forged steel stamp, M16c rivet, M04 foil zip, M14 brass thud.
   */
  playModalCluster(p: ModalClusterParams): VoiceHandle | null {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return null;

      const t0 = p.startAt ?? this.scheduleAt(0, 1);
      const attack = Math.max(MIN_ATTACK_SEC, p.attackSec);
      const hasPanner = typeof ctx.createStereoPanner === "function";
      const sources: AudioScheduledSourceNode[] = [];
      const nodes: AudioNode[] = [];

      const sumGain = ctx.createGain();
      sumGain.gain.value = 1.0;
      nodes.push(sumGain);

      // Master pass-through gate gain (child layers own >=3ms click-free attack; abort() fades smoothly via cancelAndHoldSafe)
      const masterVoiceGain = ctx.createGain();
      masterVoiceGain.gain.value = 1.0;
      nodes.push(masterVoiceGain);

      let chain: AudioNode = sumGain;
      if (p.hpFreq) {
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.setValueAtTime(this.clampFreq(ctx, p.hpFreq, 25), t0);
        chain.connect(hp);
        chain = hp;
        nodes.push(hp);
      }
      if (p.lpFreq) {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(this.clampFreq(ctx, p.lpFreq, 80), t0);
        chain.connect(lp);
        chain = lp;
        nodes.push(lp);
      }
      chain.connect(masterVoiceGain);

      // 1. Parallel resonant modal partials
      for (const m of p.partials) {
        const osc = ctx.createOscillator();
        this.applyOscWaveform(osc, undefined, m.timbre, m.wave ?? "sine");
        const f0 = this.clampFreq(ctx, m.freq);
        osc.frequency.setValueAtTime(f0, t0);
        const dec = Math.max(0.012, m.decaySec);
        if (m.freqEnd && m.freqEnd !== m.freq) {
          osc.frequency.exponentialRampToValueAtTime(this.clampFreq(ctx, m.freqEnd), t0 + dec);
        }
        if (m.detuneCents) {
          osc.detune.setValueAtTime(m.detuneCents, t0);
        }

        const g = ctx.createGain();
        g.gain.setValueAtTime(EXP_FLOOR, t0);
        g.gain.linearRampToValueAtTime(clampPos(m.gain), t0 + attack);
        g.gain.exponentialRampToValueAtTime(EXP_FLOOR, t0 + attack + dec);

        osc.connect(g);
        let mTail: AudioNode = g;
        nodes.push(osc, g);

        if (!this.reducedMotion && hasPanner && m.pan && Math.abs(m.pan) > 0.01) {
          const pn = ctx.createStereoPanner();
          pn.pan.setValueAtTime(clampPan(m.pan), t0);
          mTail.connect(pn);
          mTail = pn;
          nodes.push(pn);
        }
        mTail.connect(sumGain);
        sources.push(osc);
        osc.start(t0);
        osc.stop(t0 + attack + dec + 0.014);
      }

      // 2. Optional crisp impact noise transient
      if (p.impactNoise) {
        const n = p.impactNoise;
        const buf =
          (n.color ?? "white") === "white"
            ? this.whiteBuf
            : n.color === "pink"
              ? this.pinkBuf
              : this.brownBuf;
        if (buf) {
          const nAtk = Math.max(MIN_ATTACK_SEC, n.attackSec ?? attack);
          const nDec = Math.max(0.01, n.decaySec);
          const dur = nAtk + nDec + 0.012;
          const useStereo = !this.reducedMotion && hasPanner && (n.stereoSpread ?? 0) > 0.02;
          const pairCount = useStereo ? 2 : 1;
          for (let side = 0; side < pairCount; side++) {
            const src = ctx.createBufferSource();
            src.buffer = buf;
            let nTail: AudioNode = src;
            nodes.push(src);
            if (n.hpFreq) {
              const hp = ctx.createBiquadFilter();
              hp.type = "highpass";
              hp.frequency.setValueAtTime(this.clampFreq(ctx, n.hpFreq, 25), t0);
              nTail.connect(hp);
              nTail = hp;
              nodes.push(hp);
            }
            if (n.lpFreq) {
              const lp = ctx.createBiquadFilter();
              lp.type = "lowpass";
              lp.frequency.setValueAtTime(this.clampFreq(ctx, n.lpFreq, 80), t0);
              nTail.connect(lp);
              nTail = lp;
              nodes.push(lp);
            }
            if (n.bpFreqStart) {
              const bp = ctx.createBiquadFilter();
              bp.type = "bandpass";
              bp.frequency.setValueAtTime(this.clampFreq(ctx, n.bpFreqStart, 60), t0);
              if (n.bpFreqEnd && n.bpFreqEnd !== n.bpFreqStart) {
                bp.frequency.exponentialRampToValueAtTime(
                  this.clampFreq(ctx, n.bpFreqEnd, 60),
                  t0 + nAtk + nDec,
                );
              }
              bp.Q.value = n.bpQ ?? 2.0;
              nTail.connect(bp);
              nTail = bp;
              nodes.push(bp);
            }
            if (n.peakFreq && n.peakGainDb) {
              const pk = ctx.createBiquadFilter();
              pk.type = "peaking";
              pk.frequency.setValueAtTime(this.clampFreq(ctx, n.peakFreq, 60), t0);
              pk.gain.setValueAtTime(n.peakGainDb, t0);
              pk.Q.value = 1.6;
              nTail.connect(pk);
              nTail = pk;
              nodes.push(pk);
            }
            const ng = ctx.createGain();
            const scaledPeak = clampPos(n.gainPeak * (useStereo ? 0.68 : 1));
            ng.gain.setValueAtTime(EXP_FLOOR, t0);
            ng.gain.linearRampToValueAtTime(scaledPeak, t0 + nAtk);
            ng.gain.exponentialRampToValueAtTime(EXP_FLOOR, t0 + nAtk + nDec);
            nTail.connect(ng);
            nTail = ng;
            nodes.push(ng);

            if (!this.reducedMotion && hasPanner) {
              const pv = useStereo
                ? clampPan((n.pan ?? 0) + (side === 0 ? -(n.stereoSpread ?? 0.2) : n.stereoSpread ?? 0.2))
                : clampPan(n.pan ?? 0);
              if (Math.abs(pv) > 0.01) {
                const pn = ctx.createStereoPanner();
                pn.pan.setValueAtTime(pv, t0);
                nTail.connect(pn);
                nTail = pn;
                nodes.push(pn);
              }
            }
            // Impact noise bypasses modal HPF so full crisp crack comes through masterVoiceGain
            nTail.connect(masterVoiceGain);
            sources.push(src);
            const maxOff = Math.max(0, buf.duration - dur - 0.02);
            const off =
              maxOff > 0 ? (this.noiseCursor = (this.noiseCursor + 0.19) % maxOff) : 0;
            src.start(t0, off, Math.min(dur, buf.duration - off));
          }
        }
      }

      // 3. Optional pitch-drop desk/sub body thud (bypasses modal HPF!)
      if (p.bodyThud) {
        const b = p.bodyThud;
        const bAtk = Math.max(MIN_ATTACK_SEC, b.attackSec ?? attack);
        const bDec = Math.max(0.015, b.decaySec);
        const bDur = Math.max(0.01, b.freqDurSec ?? bDec);
        const spawnBody = (mult: number, gainVal: number, decScale: number) => {
          const osc = ctx.createOscillator();
          osc.type = b.wave ?? "sine";
          osc.frequency.setValueAtTime(this.clampFreq(ctx, b.freqStart * mult), t0);
          osc.frequency.exponentialRampToValueAtTime(
            this.clampFreq(ctx, b.freqEnd * mult),
            t0 + bDur,
          );
          let bTail: AudioNode = osc;
          nodes.push(osc);
          if (b.lpFreq) {
            const lp = ctx.createBiquadFilter();
            lp.type = "lowpass";
            lp.frequency.setValueAtTime(this.clampFreq(ctx, b.lpFreq, 80), t0);
            bTail.connect(lp);
            bTail = lp;
            nodes.push(lp);
          }
          const bg = ctx.createGain();
          const d = Math.max(0.015, bDec * decScale);
          bg.gain.setValueAtTime(EXP_FLOOR, t0);
          bg.gain.linearRampToValueAtTime(clampPos(gainVal), t0 + bAtk);
          bg.gain.exponentialRampToValueAtTime(EXP_FLOOR, t0 + bAtk + d);
          bTail.connect(bg);
          bTail = bg;
          nodes.push(bg);
          if (!this.reducedMotion && hasPanner && b.pan && Math.abs(b.pan) > 0.01) {
            const pn = ctx.createStereoPanner();
            pn.pan.setValueAtTime(clampPan(b.pan), t0);
            bTail.connect(pn);
            bTail = pn;
            nodes.push(pn);
          }
          bTail.connect(masterVoiceGain);
          sources.push(osc);
          osc.start(t0);
          osc.stop(t0 + bAtk + d + 0.014);
        };
        spawnBody(1, b.gainPeak, 1.0);
        if (b.secondHarmonicGain && b.secondHarmonicGain > 0) {
          spawnBody(2, b.gainPeak * b.secondHarmonicGain, 0.8);
        }
      }

      if (sources.length === 0) return null;
      if (
        !this.connectVoiceOutputs(ctx, p.bus, masterVoiceGain, nodes, {
          earlyRefSend: p.earlyRefSend,
          shimmerSend: p.shimmerSend,
          dryDirect: p.dryDirect,
        })
      ) {
        return null;
      }
      return this.allocateVoice(p.priority ?? 3, masterVoiceGain, sources, nodes, p.effects);
    } catch {
      return null;
    }
  }

  /**
   * Composite Helper 4: Dual-band stereo filtered air swell with concave exponential "reverse-intake" rise
   * + razor-sharp vacuum cut OR velvet shimmer tail — all in ONE VoiceHandle!
   */
  playAirSwell(p: AirSwellParams): VoiceHandle | null {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return null;
      const color = p.color ?? "pink";
      const buf =
        color === "white" ? this.whiteBuf : color === "pink" ? this.pinkBuf : this.brownBuf;
      if (!buf) return null;

      const t0 = p.startAt ?? this.scheduleAt(0, 2);
      const attack = Math.max(MIN_ATTACK_SEC, p.attackSec);
      const decay = Math.max(0.01, p.decaySec);
      const totalDur = attack + decay + 0.012;
      const peak = clampPos(p.gainPeak);
      const floor = clampPos(p.cutFloor ?? 0.0003);
      const hasPanner = typeof ctx.createStereoPanner === "function";
      const spread = this.reducedMotion ? 0 : Math.min(0.85, Math.max(0, p.stereoSpread ?? 0.35));
      const useStereo = hasPanner && spread > 0.02;

      const sources: AudioScheduledSourceNode[] = [];
      const nodes: AudioNode[] = [];

      const sumGain = ctx.createGain();
      sumGain.gain.value = 1.0;
      nodes.push(sumGain);

      const pairCount = useStereo ? 2 : 1;
      for (let side = 0; side < pairCount; side++) {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        sources.push(src);
        nodes.push(src);

        // Primary swept band
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(this.clampFreq(ctx, p.bpFreqStart, 60), t0);
        bp.frequency.exponentialRampToValueAtTime(
          this.clampFreq(ctx, p.bpFreqEnd, 60),
          t0 + attack + decay * 0.5,
        );
        bp.Q.value = p.bpQ ?? 1.8;

        let branch: AudioNode = src;
        if (p.hpFreq) {
          const hp = ctx.createBiquadFilter();
          hp.type = "highpass";
          hp.frequency.setValueAtTime(this.clampFreq(ctx, p.hpFreq, 25), t0);
          branch.connect(hp);
          branch = hp;
          nodes.push(hp);
        }
        branch.connect(bp);
        nodes.push(bp);

        const mixSide = ctx.createGain();
        mixSide.gain.value = useStereo ? 0.68 : 1.0;
        bp.connect(mixSide);
        nodes.push(mixSide);

        // Optional secondary parallel upper air shimmer band (uses crisp whiteBuf)
        if (p.highBandStart && p.highBandEnd && this.whiteBuf) {
          const hiSrc = ctx.createBufferSource();
          hiSrc.buffer = this.whiteBuf;
          hiSrc.loop = true;
          const hiBp = ctx.createBiquadFilter();
          hiBp.type = "bandpass";
          hiBp.frequency.setValueAtTime(this.clampFreq(ctx, p.highBandStart, 200), t0);
          hiBp.frequency.exponentialRampToValueAtTime(
            this.clampFreq(ctx, p.highBandEnd, 200),
            t0 + attack,
          );
          hiBp.Q.value = p.highBandQ ?? 2.4;
          const hiG = ctx.createGain();
          hiG.gain.value = p.highBandGain ?? 0.42;
          hiSrc.connect(hiBp);
          hiBp.connect(hiG);
          hiG.connect(mixSide);
          sources.push(hiSrc);
          nodes.push(hiSrc, hiBp, hiG);
          const hiOff = (this.noiseCursor = (this.noiseCursor + 0.23) % 0.6);
          hiSrc.start(t0, hiOff);
          hiSrc.stop(t0 + totalDur);
        }

        if (useStereo) {
          const pn = ctx.createStereoPanner();
          pn.pan.setValueAtTime(side === 0 ? -spread : spread, t0);
          mixSide.connect(pn);
          pn.connect(sumGain);
          nodes.push(pn);
        } else {
          mixSide.connect(sumGain);
        }

        const maxOff = Math.max(0, buf.duration - Math.min(totalDur, buf.duration * 0.5) - 0.02);
        const off = maxOff > 0 ? (this.noiseCursor = (this.noiseCursor + 0.17) % maxOff) : 0;
        src.start(t0, off);
        src.stop(t0 + totalDur);
      }

      let tail: AudioNode = sumGain;
      if (p.lpFreqStart) {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(this.clampFreq(ctx, p.lpFreqStart, 100), t0);
        if (p.lpFreqEnd && p.lpFreqEnd !== p.lpFreqStart) {
          lp.frequency.exponentialRampToValueAtTime(
            this.clampFreq(ctx, p.lpFreqEnd, 100),
            t0 + attack + decay,
          );
        }
        tail.connect(lp);
        tail = lp;
        nodes.push(lp);
      }

      // Click-free concave exponential "reverse-intake" envelope (G5-safe: EXP_FLOOR -> linear >=3ms -> exp peak -> floor)
      const envGain = ctx.createGain();
      envGain.gain.setValueAtTime(EXP_FLOOR, t0);
      if (p.concaveRise !== false && attack > 0.015) {
        const kneeVal = clampPos(peak * 0.06);
        envGain.gain.linearRampToValueAtTime(kneeVal, t0 + MIN_ATTACK_SEC);
        envGain.gain.exponentialRampToValueAtTime(peak, t0 + attack);
      } else {
        envGain.gain.linearRampToValueAtTime(peak, t0 + attack);
      }
      envGain.gain.exponentialRampToValueAtTime(floor, t0 + attack + decay);
      tail.connect(envGain);
      nodes.push(envGain);

      if (
        !this.connectVoiceOutputs(ctx, p.bus, envGain, nodes, {
          earlyRefSend: p.earlyRefSend,
          shimmerSend: p.shimmerSend,
        })
      ) {
        return null;
      }
      return this.allocateVoice(p.priority ?? 2, envGain, sources, nodes, p.effects);
    } catch {
      return null;
    }
  }

  /**
   * Composite Helper 5: Multi-layer synchronized/staggered foley stack (multiple filtered noise bands
   * + optional pitched/pitchless body thumps) packed inside ONE VoiceHandle!
   */
  playFoleyStack(p: FoleyStackParams): VoiceHandle | null {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return null;

      const t0 = p.startAt ?? this.scheduleAt(0, 1);
      const hasPanner = typeof ctx.createStereoPanner === "function";
      const sources: AudioScheduledSourceNode[] = [];
      const nodes: AudioNode[] = [];

      const masterVoiceGain = ctx.createGain();
      masterVoiceGain.gain.value = 1.0;
      nodes.push(masterVoiceGain);

      // Noise layers
      for (const layer of p.noiseLayers) {
        const buf =
          layer.color === "white"
            ? this.whiteBuf
            : layer.color === "pink"
              ? this.pinkBuf
              : this.brownBuf;
        if (!buf) continue;

        const lt = t0 + Math.max(0, layer.offsetDelaySec ?? 0);
        const atk = Math.max(MIN_ATTACK_SEC, layer.attackSec);
        const dec = Math.max(0.01, layer.decaySec);
        const dur = atk + dec + 0.012;
        const spread = this.reducedMotion ? 0 : Math.min(0.85, Math.max(0, layer.stereoSpread ?? 0));
        const useStereo = hasPanner && spread > 0.02;
        const count = useStereo ? 2 : 1;

        for (let side = 0; side < count; side++) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          let tail: AudioNode = src;
          nodes.push(src);

          if (layer.hpFreq) {
            const hp = ctx.createBiquadFilter();
            hp.type = "highpass";
            hp.frequency.setValueAtTime(this.clampFreq(ctx, layer.hpFreq, 20), lt);
            tail.connect(hp);
            tail = hp;
            nodes.push(hp);
          }
          if (layer.lpFreq) {
            const lp = ctx.createBiquadFilter();
            lp.type = "lowpass";
            lp.frequency.setValueAtTime(this.clampFreq(ctx, layer.lpFreq, 80), lt);
            if (layer.lpFreqEnd && layer.lpFreqEnd !== layer.lpFreq) {
              lp.frequency.exponentialRampToValueAtTime(
                this.clampFreq(ctx, layer.lpFreqEnd, 80),
                lt + atk + dec,
              );
            }
            tail.connect(lp);
            tail = lp;
            nodes.push(lp);
          }
          if (layer.bpFreqStart) {
            const bp = ctx.createBiquadFilter();
            bp.type = "bandpass";
            bp.frequency.setValueAtTime(this.clampFreq(ctx, layer.bpFreqStart, 60), lt);
            if (layer.bpFreqMid) {
              const midT = lt + (atk + dec) * Math.min(0.85, Math.max(0.15, layer.bpMidAtRatio ?? 0.45));
              bp.frequency.exponentialRampToValueAtTime(this.clampFreq(ctx, layer.bpFreqMid, 60), midT);
            }
            if (layer.bpFreqEnd && layer.bpFreqEnd !== layer.bpFreqStart) {
              bp.frequency.exponentialRampToValueAtTime(
                this.clampFreq(ctx, layer.bpFreqEnd, 60),
                lt + atk + dec,
              );
            }
            bp.Q.value = layer.bpQ ?? 1.8;
            tail.connect(bp);
            tail = bp;
            nodes.push(bp);
          }
          if (layer.peakFreq && layer.peakGainDb) {
            const pk = ctx.createBiquadFilter();
            pk.type = "peaking";
            pk.frequency.setValueAtTime(this.clampFreq(ctx, layer.peakFreq, 60), lt);
            pk.gain.setValueAtTime(layer.peakGainDb, lt);
            pk.Q.value = layer.peakQ ?? 1.6;
            tail.connect(pk);
            tail = pk;
            nodes.push(pk);
          }

          const g = ctx.createGain();
          const peak = clampPos(layer.gainPeak * (useStereo ? 0.68 : 1.0));
          g.gain.setValueAtTime(EXP_FLOOR, lt);
          g.gain.linearRampToValueAtTime(peak, lt + atk);
          g.gain.exponentialRampToValueAtTime(EXP_FLOOR, lt + atk + dec);
          tail.connect(g);
          tail = g;
          nodes.push(g);

          if (!this.reducedMotion && hasPanner) {
            const pStart = useStereo
              ? clampPan((layer.pan ?? 0) + (side === 0 ? -spread : spread))
              : clampPan(layer.pan ?? 0);
            const hasPanMove =
              !useStereo && layer.panEnd !== undefined && Math.abs(layer.panEnd - pStart) > 0.01;
            if (Math.abs(pStart) > 0.01 || hasPanMove) {
              const pn = ctx.createStereoPanner();
              pn.pan.setValueAtTime(pStart, lt);
              if (hasPanMove) {
                pn.pan.linearRampToValueAtTime(clampPan(layer.panEnd!), lt + atk + dec);
              }
              tail.connect(pn);
              tail = pn;
              nodes.push(pn);
            }
          }

          tail.connect(masterVoiceGain);
          sources.push(src);
          const maxOff = Math.max(0, buf.duration - dur - 0.02);
          const off =
            maxOff > 0 ? (this.noiseCursor = (this.noiseCursor + 0.17) % maxOff) : 0;
          src.start(lt, off, Math.min(dur, buf.duration - off));
        }
      }

      // Optional body thump / micro-ping tone layers
      if (p.bodyLayers) {
        for (const b of p.bodyLayers) {
          const bt = t0 + Math.max(0, b.offsetDelaySec ?? 0);
          const atk = Math.max(MIN_ATTACK_SEC, b.attackSec);
          const dec = Math.max(0.012, b.decaySec);
          const osc = ctx.createOscillator();
          this.applyOscWaveform(osc, undefined, b.timbre, b.wave ?? "sine");
          const f0 = this.clampFreq(ctx, b.freqStart);
          osc.frequency.setValueAtTime(f0, bt);
          if (b.freqEnd !== undefined && b.freqEnd !== b.freqStart) {
            osc.frequency.exponentialRampToValueAtTime(
              this.clampFreq(ctx, b.freqEnd),
              bt + Math.max(0.01, b.freqDurSec ?? dec),
            );
          }
          let tail: AudioNode = osc;
          nodes.push(osc);
          if (b.lpFreq) {
            const lp = ctx.createBiquadFilter();
            lp.type = "lowpass";
            lp.frequency.setValueAtTime(this.clampFreq(ctx, b.lpFreq, 80), bt);
            tail.connect(lp);
            tail = lp;
            nodes.push(lp);
          }
          const g = ctx.createGain();
          g.gain.setValueAtTime(EXP_FLOOR, bt);
          g.gain.linearRampToValueAtTime(clampPos(b.gainPeak), bt + atk);
          g.gain.exponentialRampToValueAtTime(EXP_FLOOR, bt + atk + dec);
          tail.connect(g);
          tail = g;
          nodes.push(g);
          if (!this.reducedMotion && hasPanner && b.pan && Math.abs(b.pan) > 0.01) {
            const pn = ctx.createStereoPanner();
            pn.pan.setValueAtTime(clampPan(b.pan), bt);
            tail.connect(pn);
            tail = pn;
            nodes.push(pn);
          }
          tail.connect(masterVoiceGain);
          sources.push(osc);
          osc.start(bt);
          osc.stop(bt + atk + dec + 0.014);
        }
      }

      if (sources.length === 0) return null;
      if (
        !this.connectVoiceOutputs(ctx, p.bus, masterVoiceGain, nodes, {
          earlyRefSend: p.earlyRefSend,
          shimmerSend: p.shimmerSend,
          dryDirect: p.dryDirect,
        })
      ) {
        return null;
      }
      return this.allocateVoice(p.priority ?? 2, masterVoiceGain, sources, nodes, p.effects);
    } catch {
      return null;
    }
  }

  /**
   * Primitive 2: Filtered deterministic noise synthesizer (white / pink / brown).
   * Upgraded with optional 3-point BP sweep, parallel 2nd resonant BP overtone, dynamic LP/pan sweep,
   * dual-offset stereo spread, and ER/Shimmer aux sends — inside ONE VoiceHandle.
   */
  playNoise(p: NoiseParams): VoiceHandle | null {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return null;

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
      const hasPanner = typeof ctx.createStereoPanner === "function";
      const spread = this.reducedMotion ? 0 : Math.min(0.85, Math.max(0, p.stereoSpread ?? 0));
      const useStereo = hasPanner && spread > 0.02;

      const sources: AudioScheduledSourceNode[] = [];
      const nodes: AudioNode[] = [];

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(EXP_FLOOR, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + attack);
      gain.gain.exponentialRampToValueAtTime(EXP_FLOOR, t0 + attack + decay);
      nodes.push(gain);

      const pairCount = useStereo ? 2 : 1;
      for (let side = 0; side < pairCount; side++) {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        sources.push(src);
        nodes.push(src);

        let preBp: AudioNode = src;
        if (p.hpFreq) {
          const hp = ctx.createBiquadFilter();
          hp.type = "highpass";
          hp.frequency.setValueAtTime(this.clampFreq(ctx, p.hpFreq, 20), t0);
          preBp.connect(hp);
          preBp = hp;
          nodes.push(hp);
        }
        if (p.lpFreq) {
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.setValueAtTime(this.clampFreq(ctx, p.lpFreq, 80), t0);
          if (p.lpFreqEnd && p.lpFreqEnd !== p.lpFreq) {
            lp.frequency.exponentialRampToValueAtTime(
              this.clampFreq(ctx, p.lpFreqEnd, 80),
              t0 + attack + decay,
            );
          }
          preBp.connect(lp);
          preBp = lp;
          nodes.push(lp);
        }

        let tail: AudioNode = preBp;
        if (p.bpFreqStart) {
          const bp = ctx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.setValueAtTime(this.clampFreq(ctx, p.bpFreqStart, 60), t0);
          if (p.bpFreqMid) {
            const midT =
              t0 + (attack + decay) * Math.min(0.85, Math.max(0.15, p.bpMidAtRatio ?? 0.45));
            bp.frequency.exponentialRampToValueAtTime(
              this.clampFreq(ctx, p.bpFreqMid, 60),
              midT,
            );
          }
          if (p.bpFreqEnd && p.bpFreqEnd !== p.bpFreqStart) {
            bp.frequency.exponentialRampToValueAtTime(
              this.clampFreq(ctx, p.bpFreqEnd, 60),
              t0 + attack + decay,
            );
          }
          bp.Q.value = p.bpQ ?? 1.8;
          preBp.connect(bp);
          nodes.push(bp);

          // Optional parallel 2nd resonant bandpass (e.g. 1.45*fc metallic titanium ring)
          if (p.bp2FreqStart) {
            const mix = ctx.createGain();
            mix.gain.value = 1.0;
            bp.connect(mix);

            const bp2 = ctx.createBiquadFilter();
            bp2.type = "bandpass";
            bp2.frequency.setValueAtTime(this.clampFreq(ctx, p.bp2FreqStart, 80), t0);
            if (p.bp2FreqEnd && p.bp2FreqEnd !== p.bp2FreqStart) {
              bp2.frequency.exponentialRampToValueAtTime(
                this.clampFreq(ctx, p.bp2FreqEnd, 80),
                t0 + attack + decay,
              );
            }
            bp2.Q.value = p.bp2Q ?? 6.0;
            const bp2G = ctx.createGain();
            bp2G.gain.value = p.bp2Gain ?? 0.25;
            preBp.connect(bp2);
            bp2.connect(bp2G);
            bp2G.connect(mix);
            nodes.push(bp2, bp2G, mix);
            tail = mix;
          } else {
            tail = bp;
          }
        }

        if (p.peakFreq && p.peakGainDb) {
          const pk = ctx.createBiquadFilter();
          pk.type = "peaking";
          pk.frequency.setValueAtTime(this.clampFreq(ctx, p.peakFreq, 60), t0);
          pk.gain.setValueAtTime(p.peakGainDb, t0);
          pk.Q.value = p.peakQ ?? 1.6;
          tail.connect(pk);
          tail = pk;
          nodes.push(pk);
        }

        if (useStereo) {
          const sideScale = ctx.createGain();
          sideScale.gain.value = 0.68;
          const pn = ctx.createStereoPanner();
          pn.pan.setValueAtTime(
            clampPan((p.pan ?? 0) + (side === 0 ? -spread : spread)),
            t0,
          );
          tail.connect(sideScale);
          sideScale.connect(pn);
          pn.connect(gain);
          nodes.push(sideScale, pn);
        } else {
          tail.connect(gain);
        }

        const maxOffset = Math.max(0, buf.duration - totalDur - 0.02);
        const offset =
          p.offsetSec !== undefined && side === 0
            ? Math.min(maxOffset, Math.max(0, p.offsetSec))
            : maxOffset > 0
              ? (this.noiseCursor = (this.noiseCursor + 0.17) % maxOffset)
              : 0;
        src.start(t0, offset, Math.min(totalDur, buf.duration - offset));
      }

      let outTail: AudioNode = gain;
      if (!useStereo && !this.reducedMotion && hasPanner) {
        const pStart = clampPan(p.pan ?? 0);
        const hasPanSweep = p.panEnd !== undefined && Math.abs(p.panEnd - pStart) > 0.01;
        if (Math.abs(pStart) > 0.01 || hasPanSweep) {
          const panner = ctx.createStereoPanner();
          panner.pan.setValueAtTime(pStart, t0);
          if (hasPanSweep) {
            panner.pan.linearRampToValueAtTime(clampPan(p.panEnd!), t0 + attack + decay);
          }
          outTail.connect(panner);
          outTail = panner;
          nodes.push(panner);
        }
      }

      if (
        !this.connectVoiceOutputs(ctx, p.bus, outTail, nodes, {
          earlyRefSend: p.earlyRefSend,
          shimmerSend: p.shimmerSend,
          dryDirect: p.dryDirect,
        })
      ) {
        return null;
      }

      return this.allocateVoice(p.priority ?? 2, gain, sources, nodes, p.effects);
    } catch {
      return null;
    }
  }

  /**
   * Primitive 3: Multi-voice D-major chord player with ±4c JND-safe micro-variation.
   * Supports custom PeriodicWave timbres, stereo unison, FM sparkle attacks, overtones,
   * 3-point brass filter bloom, AM/vibrato LFOs, dip cuts, and ER/Shimmer sends.
   * Returns allocated VoiceHandles (100% backward-compatible with void callers).
   */
  playChord(
    bus: AudioBusId,
    notes: readonly ChordNoteSpec[],
    startAt?: number,
    priority: VoicePriority = 3,
    effects?: EffectController,
    detuneChannel = "chord",
  ): VoiceHandle[] {
    const ctx = this.ensureContext();
    if (!ctx) return [];

    const baseTime = startAt ?? this.scheduleAt(0, 2);
    const micro = this.nextMicroJitter(detuneChannel);
    const detuneCents = micro * 4.0; // Strictly locked <= ±4 cents (Wier et al. 1977 JND)
    const lpJitter = 1 + micro * 0.05;
    const handles: VoiceHandle[] = [];

    for (const n of notes) {
      const h = this.playTone({
        bus,
        wave: n.wave,
        timbre: n.timbre,
        freqStart: n.freq,
        gainPeak: n.gain,
        attackSec: Math.max(MIN_ATTACK_SEC, n.attackSec),
        decaySec: Math.max(0.03, n.decaySec),
        startAt: baseTime + n.staggerSec,
        filterType: n.lpStart ? "lowpass" : undefined,
        filterFreqStart: n.lpStart ? n.lpStart * lpJitter : undefined,
        filterFreqPeak: n.lpPeak ? n.lpPeak * lpJitter : undefined,
        filterPeakAtSec: n.lpPeakAt,
        filterFreqEnd: n.lpEnd ? n.lpEnd * lpJitter : undefined,
        filterQ: n.filterQ,
        pan: n.pan,
        detuneCents,
        unisonDetuneCents: n.unisonDetuneCents ?? n.unisonCents,
        unisonVoices: n.unisonVoices,
        stereoWidth: n.stereoWidth,
        subGain: n.subGain,
        overtones: n.overtones,
        fmRatio: n.fmRatio,
        fmIndex: n.fmIndex,
        fmDepthHz: n.fmDepthHz,
        fmDecaySec: n.fmDecaySec,
        amRateHz: n.amRateHz,
        amDepth: n.amDepth,
        amInvert: n.amInvert,
        vibratoRateHz: n.vibratoRateHz,
        vibratoDepthCents: n.vibratoDepthCents,
        dipAtSec: n.dipAtSec,
        dipGainRatio: n.dipGainRatio,
        dipRampSec: n.dipRampSec,
        earlyRefSend: n.earlyRefSend,
        shimmerSend: n.shimmerSend,
        priority,
        effects,
      });
      if (h) handles.push(h);
    }
    return handles;
  }

  // ==========================================================================
  // Core First-Screen Recipes (UI Tick, M01-M07, M09 Standard Flip & Chords)
  // ==========================================================================

  /** Multi-layered tactile parchment/key micro-click (45ms cooldown, ±25c 3-bin jitter, never packOwned). */
  playUiTick(): void {
    const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (nowMs - this.lastUiAt < 45) return;
    this.lastUiAt = nowMs;
    const j = this.nextMicroJitter("ui_tick");
    const pitchScale = Math.pow(2, (j * 25) / 1200);
    const t0 = this.scheduleAt(0, 1);

    // 3-track tactile micro-click inside 1 VoiceHandle: wood key body + parchment transient + damped cabinet air
    this.playFoleyStack({
      bus: "ui",
      startAt: t0,
      earlyRefSend: 0.06,
      priority: 1,
      bodyLayers: [
        {
          timbre: "wood",
          wave: "triangle",
          freqStart: 587.33 * pitchScale,
          freqEnd: 293.66 * pitchScale,
          freqDurSec: 0.03,
          lpFreq: 1600,
          gainPeak: 0.088,
          attackSec: 0.0035,
          decaySec: 0.034,
        },
      ],
      noiseLayers: [
        {
          color: "white",
          bpFreqStart: 2450 * (1 + j * 0.06),
          bpQ: 3.2,
          gainPeak: 0.052,
          attackSec: 0.003,
          decaySec: 0.012,
        },
        {
          color: "pink",
          lpFreq: 1200,
          bpFreqStart: 780 * (1 + j * 0.05),
          bpQ: 1.4,
          gainPeak: 0.036,
          attackSec: 0.004,
          decaySec: 0.022,
        },
      ],
    });
  }

  /** M01: 3-track cold matte anodized titanium foil touch (<= 50ms, ultra-dry 0% reverb). */
  playFoilTouch(effects?: EffectController): void {
    const t0 = this.scheduleAt(0, 1);
    const iosBoost = this.iosNearFieldScale(1.5); // +1.5 dB near-field transient substitute
    const j = this.nextMicroJitter("foil_touch");

    // Tracks 1 & 2: Sub finger-pad press + matte titanium micro-crinkle + high metallic air sheen (1 VoiceHandle)
    this.playFoleyStack({
      bus: "foil",
      startAt: t0,
      dryDirect: true,
      priority: 1,
      effects,
      bodyLayers: [
        {
          wave: "sine",
          freqStart: 162 * (1 + j * 0.04),
          freqEnd: 92,
          freqDurSec: 0.018,
          gainPeak: 0.066 * iosBoost,
          attackSec: 0.003,
          decaySec: 0.019,
        },
      ],
      noiseLayers: [
        {
          color: "white",
          bpFreqStart: 3100 * (1 + j * 0.05),
          bpQ: 4.2,
          gainPeak: 0.082 * iosBoost,
          attackSec: 0.003,
          decaySec: 0.024,
          stereoSpread: 0.14,
        },
        {
          color: "white",
          hpFreq: 3800,
          bpFreqStart: 4550,
          bpQ: 6.2,
          gainPeak: 0.034 * iosBoost,
          attackSec: 0.003,
          decaySec: 0.016,
        },
      ],
    });

    // Track 3: Tiny cold titanium FM sheen ping (4.1 kHz, 15ms ultra-dry)
    this.playFmVoice({
      bus: "foil",
      freqStart: 4100 * (1 + j * 0.03),
      carrierWave: "sine",
      modRatio: 1.414,
      modIndex: 0.55,
      modDecaySec: 0.012,
      gainPeak: 0.024 * iosBoost,
      attackSec: 0.003,
      decaySec: 0.015,
      startAt: t0,
      dryDirect: true,
      priority: 1,
      effects,
    });
  }

  /**
   * M02: Multi-track piecewise pseudo-haptic tear friction + resonant 1.45*fc metallic ring
   * + velocity snaplets + Seg-2 taut membrane tension bed.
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

    // Tracks 1 & 2: Primary anodized foil crinkle + parallel 1.45*fc (Q=6.5, -13 dB) titanium ring (1 VoiceHandle)
    this.playNoise({
      bus: "foil",
      color: "white",
      bpFreqStart: fc,
      bpQ: q,
      bp2FreqStart: Math.min(6400, fc * 1.45),
      bp2Q: 6.5,
      bp2Gain: 0.22,
      gainPeak: Math.min(0.28, Math.max(0.077, gGrain)),
      attackSec: 0.006,
      decaySec: 0.044,
      startAt: t0,
      pan,
      priority: 1,
      effects,
    });

    // Track 3: Micro-fiber rip body + crisp velocity snaplets (when actively tearing or under Seg-2 tension)
    if (vHat > 0.22 || R > 0.15) {
      this.playFoleyStack({
        bus: "foil",
        startAt: t0 + 0.004,
        priority: 1,
        effects,
        noiseLayers: [
          {
            color: "pink",
            bpFreqStart: Math.max(650, fc * 0.46),
            bpQ: 2.0,
            gainPeak: Math.min(0.095, gGrain * 0.34),
            attackSec: 0.004,
            decaySec: 0.028,
            pan: pan * 0.85,
          },
          {
            color: "white",
            hpFreq: 3400,
            bpFreqStart: Math.min(6200, fc * 1.25 + 600),
            bpQ: 4.5,
            gainPeak: Math.min(0.068, gGrain * (0.18 + 0.16 * vHat)),
            attackSec: 0.003,
            decaySec: 0.011,
            pan: clampPan(pan + (jitter >= 0 ? 0.08 : -0.08)),
          },
        ],
      });
    }

    // Track 4: Seg-2 continuous taut membrane tension bed (0.15 <= u < 0.30)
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
      const hasPanner = typeof ctx.createStereoPanner === "function";

      if (!this.tensionSrc || !this.tensionFilter || !this.tensionGain) {
        const src = ctx.createBufferSource();
        src.buffer = this.whiteBuf;
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.value = 5.5;
        const g = ctx.createGain();
        g.gain.setValueAtTime(EXP_FLOOR, now);

        // Companion taut titanium stress membrane harmonic
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(380, now);
        const oBp = ctx.createBiquadFilter();
        oBp.type = "bandpass";
        oBp.Q.value = 3.2;
        const oGain = ctx.createGain();
        oGain.gain.setValueAtTime(EXP_FLOOR, now);

        const outTarget: AudioNode = hasPanner ? ctx.createStereoPanner() : this.foilBus;
        if (hasPanner) {
          this.tensionPanner = outTarget as StereoPannerNode;
          this.tensionPanner.pan.setValueAtTime(0, now);
          this.tensionPanner.connect(this.foilBus);
        }

        src.connect(bp);
        bp.connect(g);
        g.connect(outTarget);

        osc.connect(oBp);
        oBp.connect(oGain);
        oGain.connect(outTarget);

        src.start(now);
        osc.start(now);
        this.tensionSrc = src;
        this.tensionFilter = bp;
        this.tensionGain = g;
        this.tensionOsc = osc;
        this.tensionOscFilter = oBp;
        this.tensionOscGain = oGain;
      }

      this.tensionFilter.frequency.setTargetAtTime(2600 + 1400 * R, now, 0.015);
      this.tensionGain.gain.setTargetAtTime(
        EXP_FLOOR + 0.045 * Math.pow(R, 1.5),
        now,
        0.015,
      );
      if (this.tensionOsc && this.tensionOscFilter && this.tensionOscGain) {
        this.tensionOsc.frequency.setTargetAtTime(380 + 260 * R, now, 0.018);
        this.tensionOscFilter.frequency.setTargetAtTime(1150 + 950 * R, now, 0.018);
        this.tensionOscGain.gain.setTargetAtTime(
          EXP_FLOOR + 0.02 * Math.pow(R, 1.7),
          now,
          0.018,
        );
      }
      if (this.tensionPanner) {
        const focusPan = this.reducedMotion ? 0 : -0.1 + 0.2 * R;
        this.tensionPanner.pan.setTargetAtTime(focusPan, now, 0.02);
      }
    } catch {
      // Safe no-op
    }
  }

  stopTearTension(): void {
    try {
      const c = this.ctx;
      if (c) {
        const now = c.currentTime;
        if (this.tensionGain) {
          cancelAndHoldSafe(this.tensionGain.gain, now);
          this.tensionGain.gain.linearRampToValueAtTime(EXP_FLOOR, now + 0.015);
        }
        if (this.tensionOscGain) {
          cancelAndHoldSafe(this.tensionOscGain.gain, now);
          this.tensionOscGain.gain.linearRampToValueAtTime(EXP_FLOOR, now + 0.015);
        }
      }
      const src = this.tensionSrc;
      const flt = this.tensionFilter;
      const g = this.tensionGain;
      const osc = this.tensionOsc;
      const oFlt = this.tensionOscFilter;
      const oG = this.tensionOscGain;
      const pn = this.tensionPanner;

      this.tensionSrc = null;
      this.tensionFilter = null;
      this.tensionGain = null;
      this.tensionOsc = null;
      this.tensionOscFilter = null;
      this.tensionOscGain = null;
      this.tensionPanner = null;

      const stopAt = c ? c.currentTime + 0.018 : undefined;
      for (const s of [src, osc]) {
        if (s) {
          try {
            s.stop(stopAt);
          } catch {
            // ignore
          }
        }
      }
      setTimeout(() => {
        for (const n of [src, flt, g, osc, oFlt, oG, pn]) {
          try {
            n?.disconnect();
          } catch {
            // ignore
          }
        }
      }, 28);
    } catch {
      // Safe no-op
    }
  }

  /** M03: Multi-layer damped foil crease relaxation (15–29.9% ONLY; <15% strictly silent!). */
  playTearRebound(progress: number, effects?: EffectController): void {
    this.stopTearTension();
    if (!Number.isFinite(progress) || progress < 0.15 || progress >= 0.3) return;
    const t0 = this.scheduleAt(0, 1);

    if (this.reducedMotion) {
      // Single compressed relaxation <= 90ms (Dir3 §3.3 M03 RM)
      this.playFoleyStack({
        bus: "foil",
        startAt: t0,
        priority: 1,
        effects,
        noiseLayers: [
          {
            color: "white",
            hpFreq: 400,
            bpFreqStart: 2000,
            bpFreqEnd: 950,
            bpQ: 1.8,
            gainPeak: 0.07,
            attackSec: 0.006,
            decaySec: 0.08,
          },
          {
            color: "pink",
            lpFreq: 950,
            bpFreqStart: 640,
            bpFreqEnd: 380,
            bpQ: 1.2,
            gainPeak: 0.032,
            attackSec: 0.008,
            decaySec: 0.072,
          },
        ],
      });
      return;
    }

    // Standard 3-track double-wave crease settle + warm paper backing sigh (150ms, 1 VoiceHandle)
    this.playFoleyStack({
      bus: "foil",
      startAt: t0,
      earlyRefSend: 0.08,
      priority: 1,
      effects,
      noiseLayers: [
        {
          color: "white",
          hpFreq: 400,
          bpFreqStart: 2400,
          bpFreqEnd: 1100,
          bpQ: 1.8,
          gainPeak: 0.082,
          attackSec: 0.006,
          decaySec: 0.055,
          pan: -0.09,
        },
        {
          color: "white",
          offsetDelaySec: 0.056,
          hpFreq: 400,
          bpFreqStart: 1550,
          bpFreqEnd: 950,
          bpQ: 1.8,
          gainPeak: 0.048,
          attackSec: 0.008,
          decaySec: 0.084,
          pan: 0.09,
        },
        {
          color: "pink",
          offsetDelaySec: 0.012,
          lpFreq: 950,
          bpFreqStart: 620,
          bpFreqEnd: 350,
          bpQ: 1.2,
          gainPeak: 0.042,
          attackSec: 0.012,
          decaySec: 0.092,
        },
      ],
      bodyLayers: [
        {
          wave: "sine",
          offsetDelaySec: 0.01,
          freqStart: 126,
          freqEnd: 76,
          freqDurSec: 0.048,
          lpFreq: 280,
          gainPeak: 0.032,
          attackSec: 0.006,
          decaySec: 0.046,
        },
      ],
    });
  }

  /**
   * M04: 5-track pressurized titanium foil decompression snap (<= 115ms standard / <= 90ms RM).
   * Tracks: (1) Centered vacuum pop + 2nd harm, (2) Explosive shear crack, (3) Metallic FM zip,
   * (4) 6.2kHz foil micro-sparkle, (5) Stereo pressurized air-release tail (omitted in RM).
   */
  playTearSnap(
    effects?: EffectController,
    startAtOverride?: number,
    compactTail = false,
  ): void {
    this.stopTearTension();
    const t0 = startAtOverride ?? this.scheduleAt(0, 1);
    const iosBoost = this.iosNearFieldScale(2.0); // +2.0 dB near-field substitute
    const j = this.nextMicroJitter("tear_snap");

    // Tracks 1, 2 & 5: Vacuum pop + 2nd harm + explosive shear crack + stereo air-release tail (1 VoiceHandle)
    const snapScale = compactTail ? 0.74 : 1.0; // Dir3 §3.2: M05 uses compressed snap (-1 dB vs full M04)
    const noiseLayers: FoleyNoiseLayer[] = [
      // Explosive high-shear crack (18ms)
      {
        color: "white",
        hpFreq: 2200,
        lpFreq: 7600,
        peakFreq: 4600,
        peakGainDb: 5.0,
        peakQ: 1.6,
        gainPeak: Math.min(0.95, 0.92 * snapScale * iosBoost),
        attackSec: 0.003,
        decaySec: 0.018,
        stereoSpread: 0.28,
      },
      // 5.6 kHz foil micro-sparkle edge burst
      {
        color: "white",
        hpFreq: 3800,
        bpFreqStart: 5600 * (1 + j * 0.04),
        bpQ: 3.4,
        gainPeak: 0.23 * snapScale * iosBoost,
        attackSec: 0.003,
        decaySec: 0.022,
        stereoSpread: 0.38,
      },
    ];

    if (!this.reducedMotion) {
      const tailDec = compactTail ? 0.052 : 0.094;
      noiseLayers.push(
        {
          color: "white",
          offsetDelaySec: 0.016,
          bpFreqStart: 3500,
          bpFreqEnd: 1450,
          bpQ: 1.9,
          gainPeak: compactTail ? 0.16 : 0.26,
          attackSec: 0.008,
          decaySec: tailDec,
          stereoSpread: 0.44,
        },
        {
          color: "pink",
          offsetDelaySec: 0.012,
          bpFreqStart: 1350,
          bpFreqEnd: 580,
          bpQ: 1.3,
          gainPeak: compactTail ? 0.1 : 0.16,
          attackSec: 0.008,
          decaySec: tailDec * 0.88,
          stereoSpread: 0.34,
        },
      );
    }

    this.playFoleyStack({
      bus: "foil",
      startAt: t0,
      earlyRefSend: this.reducedMotion ? 0.06 : 0.2,
      priority: 2,
      effects,
      noiseLayers,
      bodyLayers: [
        // Centered vacuum pop (210 -> 54 Hz)
        {
          wave: "sine",
          freqStart: 210,
          freqEnd: 54,
          freqDurSec: 0.056,
          gainPeak: 0.78 * snapScale,
          attackSec: 0.003,
          decaySec: this.reducedMotion ? 0.06 : 0.076,
          pan: 0,
        },
        // Mobile 2nd harmonic punch (420 -> 108 Hz)
        {
          wave: "sine",
          freqStart: 420,
          freqEnd: 108,
          freqDurSec: 0.052,
          gainPeak: 0.34 * snapScale * iosBoost,
          attackSec: 0.003,
          decaySec: 0.054,
          pan: 0,
        },
      ],
    });

    // Track 3: Fast metallic FM zip transient (2.6 -> 4.9 kHz, 22ms; 1 VoiceHandle)
    this.playFmVoice({
      bus: "foil",
      freqStart: 2600 * (1 + j * 0.04),
      freqEnd: 4900,
      freqDurSec: 0.022,
      carrierWave: "sine",
      modRatio: 1.414,
      modIndex: 1.35,
      modDecaySec: 0.018,
      gainPeak: 0.22 * snapScale * iosBoost,
      attackSec: 0.003,
      decaySec: 0.028,
      startAt: t0,
      unisonDetuneCents: 14,
      stereoWidth: 0.34,
      earlyRefSend: 0.18,
      priority: 2,
      effects,
    });
  }

  /** M05: Shortcut tap / batch re-open foil tear (<= 175ms standard / <= 120ms reducedMotion). */
  playQuickTear(effects?: EffectController): void {
    this.stopTearTension();
    const base = this.scheduleAt(0, 2);
    if (this.reducedMotion) {
      this.playNoise({
        bus: "foil",
        color: "white",
        bpFreqStart: 2200,
        bpQ: 3.0,
        bp2FreqStart: 3200,
        bp2Q: 5.5,
        bp2Gain: 0.22,
        gainPeak: 0.14,
        attackSec: 0.006,
        decaySec: 0.036,
        startAt: base,
        priority: 2,
        effects,
      });
      this.playTearSnap(effects, base + 0.06, true);
      return;
    }

    // 2 escalating stereo-swept dual-band foil grains -> compressed 100ms decompression snap (total <= 175ms!)
    this.playNoise({
      bus: "foil",
      color: "white",
      bpFreqStart: 2100,
      bpFreqEnd: 2650,
      bpQ: 3.0,
      bp2FreqStart: 3050,
      bp2Q: 5.8,
      bp2Gain: 0.24,
      gainPeak: 0.158,
      attackSec: 0.006,
      decaySec: 0.036,
      startAt: base,
      pan: -0.22,
      panEnd: 0.0,
      priority: 2,
      effects,
    });
    this.playNoise({
      bus: "foil",
      color: "white",
      bpFreqStart: 3600,
      bpFreqEnd: 4300,
      bpQ: 3.8,
      bp2FreqStart: 5100,
      bp2Q: 6.0,
      bp2Gain: 0.24,
      gainPeak: 0.22,
      attackSec: 0.006,
      decaySec: 0.042,
      startAt: base + 0.042,
      pan: 0.0,
      panEnd: 0.22,
      priority: 2,
      effects,
    });
    this.playTearSnap(effects, base + 0.1, true);
  }

  /**
   * M06: Anti-Soft-LDW luxury matte cotton-paper archival ledger (F10 / Dixon et al. 2015).
   * STRICT WALL: uiBus ONLY, zero shimmer, ALL filters <= 880 Hz, Centroid <= 500 Hz,
   * zero ascending pitch, duration <= 130ms, >= 8 dB quieter than NEW SR+, 65ms coalesce gate.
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
      // 3-track tactile matte cotton fold + damped desk body (<= 82ms, all filters <= 860 Hz, strictly descending)
      this.playFoleyStack({
        bus: "ui",
        startAt: t0,
        priority: 1,
        effects,
        noiseLayers: [
          {
            color: "pink",
            lpFreq: 860,
            bpFreqStart: Math.min(780, 660 * freqScale),
            bpFreqEnd: Math.min(450, 380 * freqScale),
            bpQ: 1.0,
            gainPeak: 0.46,
            attackSec: 0.007,
            decaySec: 0.068,
            stereoSpread: 0.06,
          },
          {
            color: "brown",
            offsetDelaySec: 0.008,
            lpFreq: 420,
            gainPeak: 0.3,
            attackSec: 0.007,
            decaySec: 0.058,
          },
        ],
        bodyLayers: [
          {
            wave: "triangle",
            offsetDelaySec: 0.012,
            freqStart: 132 * freqScale,
            freqEnd: 78 * freqScale,
            freqDurSec: 0.038,
            lpFreq: 300,
            gainPeak: 0.34,
            attackSec: 0.006,
            decaySec: 0.056,
          },
        ],
      });
      return;
    }

    // Batch 4-track luxury matte cotton archive inside 1 VoiceHandle (<= 112ms, all filters <= 860 Hz!)
    this.playFoleyStack({
      bus: "ui",
      startAt: t0,
      priority: 1,
      effects,
      noiseLayers: [
        // Track 1: Heavy architectural cotton-paper slide
        {
          color: "pink",
          lpFreq: 860,
          bpFreqStart: Math.min(680, 620 * freqScale),
          bpFreqEnd: Math.min(430, 360 * freqScale),
          bpQ: 1.05,
          gainPeak: 0.56, // Warm audible matte cotton (~ -20.5 dBFS @v0.8, still >= 8 dB below NEW SR+)
          attackSec: 0.012,
          decaySec: 0.094,
          stereoSpread: 0.05,
        },
        // Track 3: Soft cotton sheet-edge brush
        {
          color: "brown",
          offsetDelaySec: 0.014,
          lpFreq: 540,
          bpFreqStart: 360,
          bpFreqEnd: 220,
          bpQ: 1.0,
          gainPeak: 0.36,
          attackSec: 0.01,
          decaySec: 0.07,
        },
        // Track 4a/4b: 3-row subtle paper ledger whisper (Dir3 §3.2, <= 680 Hz)
        {
          color: "pink",
          offsetDelaySec: 0.02,
          lpFreq: 680,
          bpFreqStart: 480,
          bpQ: 1.0,
          gainPeak: 0.2,
          attackSec: 0.005,
          decaySec: 0.024,
          pan: -0.04,
        },
        {
          color: "pink",
          offsetDelaySec: 0.042,
          lpFreq: 660,
          bpFreqStart: 450,
          bpQ: 1.0,
          gainPeak: 0.18,
          attackSec: 0.005,
          decaySec: 0.024,
          pan: 0.04,
        },
      ],
      bodyLayers: [
        // Track 2: Damped desk weight settle (strictly descending 125 -> 74 Hz, LP 280 Hz)
        {
          wave: "triangle",
          offsetDelaySec: 0.024,
          freqStart: 125 * freqScale,
          freqEnd: 74 * freqScale,
          freqDurSec: 0.042,
          lpFreq: 280,
          gainPeak: 0.38,
          attackSec: 0.006,
          decaySec: 0.056,
        },
      ],
    });
  }

  /**
   * M07: 5-track anticipation riser + concave breath suck-in + double-beat ("lub-dub")
   * missing-fundamental PeriodicWave heartbeat + razor-sharp silence vacuum (>= 40 dB drop!).
   * Reduced-motion: strictly 1 neutral oscillator <= 120ms (A-F9 / G6).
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

      // A-F9 / G6: Reduced-motion strictly 1 neutral oscillator finishing <= 120ms (0 heartbeat overflow)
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
      const tCut = t0 + activeSec;
      const cutEnd = tCut + 0.012; // 12ms razor cut to 0.0003 (-70.5 dBFS)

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
        tierHint === "ur" ? 0.34 : tierHint === "ssr" ? 0.27 : tierHint === "sr" ? 0.2 : 0.14;
      const hasPanner = typeof ctx.createStereoPanner === "function";

      // Track 1: Wide stereo unison choir/brass harmonic riser (A3 -> endFreq, resonant LPF 700 -> 3600 Hz)
      const riserSources: AudioScheduledSourceNode[] = [];
      const riserNodes: AudioNode[] = [];
      const riserMix = ctx.createGain();
      riserMix.gain.value = 1.0;
      riserNodes.push(riserMix);

      const unisonSpread = tierHint === "ur" ? 11 : isHigh ? 9 : 6;
      const panSpread = tierHint === "ur" ? 0.48 : isHigh ? 0.36 : 0.2;
      const riserTimbre: TimbreWaveId = isHigh ? "brass" : "choir";

      for (const [det, pv, sc] of [
        [-unisonSpread, -panSpread, 0.56],
        [unisonSpread, panSpread, 0.56],
      ] as const) {
        const o = ctx.createOscillator();
        this.applyOscWaveform(o, undefined, riserTimbre, isHigh ? "sawtooth" : "triangle");
        o.frequency.setValueAtTime(220, t0);
        o.frequency.exponentialRampToValueAtTime(endFreq, tCut);
        o.detune.setValueAtTime(det, t0);
        const og = ctx.createGain();
        og.gain.value = sc;
        o.connect(og);
        if (hasPanner) {
          const pn = ctx.createStereoPanner();
          pn.pan.setValueAtTime(pv, t0);
          og.connect(pn);
          pn.connect(riserMix);
          riserNodes.push(pn);
        } else {
          og.connect(riserMix);
        }
        riserSources.push(o);
        riserNodes.push(o, og);
      }

      // Subtle upper dominant harmonic tension sheen for SSR/UR (never full rarity chord!)
      if (isHigh) {
        const hi = ctx.createOscillator();
        this.applyOscWaveform(hi, undefined, "choir", "triangle");
        hi.frequency.setValueAtTime(329.63, t0); // E4 (dominant 5th of A)
        hi.frequency.exponentialRampToValueAtTime(endFreq * 1.5, tCut);
        const hg = ctx.createGain();
        hg.gain.value = tierHint === "ur" ? 0.2 : 0.14;
        hi.connect(hg);
        hg.connect(riserMix);
        riserSources.push(hi);
        riserNodes.push(hi, hg);
      }

      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(700, t0);
      lp.frequency.exponentialRampToValueAtTime(
        tierHint === "ur" ? 3600 : isHigh ? 2800 : 1850,
        tCut,
      );
      lp.Q.value = isHigh ? 2.2 : 1.4;

      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(EXP_FLOOR, t0);
      rGain.gain.linearRampToValueAtTime(peakGain, t0 + Math.max(0.02, activeSec * 0.9));
      rGain.gain.exponentialRampToValueAtTime(0.0003, cutEnd);

      riserMix.connect(lp);
      lp.connect(rGain);
      rGain.connect(this.riserBus);
      riserNodes.push(lp, rGain);

      this.allocateVoice(3, rGain, riserSources, riserNodes, effects);
      for (const s of riserSources) {
        s.start(t0);
        s.stop(cutEnd + 0.004);
      }

      // Track 2: Centered dominant sub-drone (A1 55 -> A2 110 Hz, paired 12ms cut!)
      if (tierHint !== "low" && activeSec >= 0.2) {
        const subOsc = ctx.createOscillator();
        subOsc.type = "sine";
        subOsc.frequency.setValueAtTime(isHigh ? 55 : 110, t0);
        subOsc.frequency.exponentialRampToValueAtTime(110, tCut);
        const subLp = ctx.createBiquadFilter();
        subLp.type = "lowpass";
        subLp.frequency.setValueAtTime(240, t0);
        const subG = ctx.createGain();
        subG.gain.setValueAtTime(EXP_FLOOR, t0);
        subG.gain.linearRampToValueAtTime(
          tierHint === "ur" ? 0.16 : isHigh ? 0.13 : 0.09,
          t0 + Math.max(0.02, activeSec * 0.88),
        );
        subG.gain.exponentialRampToValueAtTime(0.0003, cutEnd);
        subOsc.connect(subLp);
        subLp.connect(subG);
        subG.connect(this.riserBus);
        this.allocateVoice(3, subG, [subOsc], [subOsc, subLp, subG], effects);
        subOsc.start(t0);
        subOsc.stop(cutEnd + 0.004);
      }

      // Track 3: Concave exponential reverse-intake breath suck-in cutting cleanly at activeSec!
      if (activeSec >= 0.18) {
        this.playAirSwell({
          bus: "riser",
          color: "pink",
          startAt: t0,
          attackSec: activeSec,
          decaySec: 0.012,
          gainPeak: tierHint === "ur" ? 0.185 : isHigh ? 0.14 : 0.068,
          hpFreq: 340,
          bpFreqStart: 480,
          bpFreqEnd: tierHint === "ur" ? 3600 : isHigh ? 2600 : 1650,
          bpQ: 2.0,
          highBandStart: isHigh ? 1900 : undefined,
          highBandEnd: isHigh ? 4800 : undefined,
          highBandQ: 2.6,
          highBandGain: 0.44,
          stereoSpread: tierHint === "ur" ? 0.46 : isHigh ? 0.38 : 0.2,
          concaveRise: true,
          cutFloor: 0.0003,
          priority: 2,
          effects,
        });
      }

      // Shared post-wet ReverbReturnDuck (-34 dB = 0.02 across ALL 3 wet buses -> >= 42 dB M07 vacuum!)
      if (silenceSec >= 0.05) {
        this.duckReverbReturn(
          0.02, // -34 dB across Late Reverb + Early-Reflections + Shimmer Ping-Pong
          tCut,
          0.015,
          tCut + silenceSec,
          0.008,
        );
      }

      // Track 4: Visceral double-beat ("lub-dub") missing-fundamental PeriodicWave heartbeat (SSR/UR)
      if (isHigh && activeSec >= 0.35) {
        const pulses = tierHint === "ur" ? 3 : 2;
        const step = activeSec / (pulses + 0.65);
        for (let i = 0; i < pulses; i++) {
          const th = t0 + step * i;
          // Strict guard: primary pulse MUST finish >= 20ms before silence opens!
          if (th + 0.165 > tCut - 0.02) break;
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
          // Companion "dub" chest echo (+135ms, -5 dB softer, strictly guarded before silence!)
          const tDub = th + 0.135;
          if (tDub + 0.125 <= tCut - 0.02) {
            this.playTone({
              bus: "riser",
              periodicWave: this.heartbeatWave ?? undefined,
              wave: "sine",
              freqStart: 48,
              freqEnd: 35,
              freqDurSec: 0.095,
              filterType: "lowpass",
              filterFreqStart: 240,
              filterQ: 0.707,
              gainPeak: 0.19,
              attackSec: 0.016,
              decaySec: 0.095,
              startAt: tDub,
              priority: 2,
              effects,
            });
          }
        }
      }
    } catch {
      // Safe silent fallback
    }
  }

  /**
   * M09: Multi-track card flip aerodynamic whoosh + zero-crossing paper settle + unified D-major reveal chord.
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

    // Segment 1 (0..130ms): 2-layer stereo aerodynamic card flip whoosh (skipped in RM)
    if (hitOffset > 0) {
      const j = this.nextMicroJitter("flip");
      this.playFoleyStack({
        bus: "foil",
        startAt: tBase,
        earlyRefSend: 0.1,
        priority: 1,
        effects,
        noiseLayers: [
          {
            color: "pink",
            bpFreqStart: 520 * (1 + j * 0.08),
            bpFreqEnd: 1380 * (1 + j * 0.08),
            bpQ: 1.2,
            gainPeak: 0.145,
            attackSec: 0.035,
            decaySec: 0.09,
            stereoSpread: 0.18,
          },
          {
            color: "white",
            offsetDelaySec: 0.015,
            bpFreqStart: 1350,
            bpFreqEnd: 2550,
            bpQ: 1.8,
            gainPeak: 0.068,
            attackSec: 0.028,
            decaySec: 0.075,
            pan: -0.14,
            panEnd: 0.14,
          },
        ],
      });
    }

    // Segment 2 (130ms / 0ms RM): 2-layer crisp paper face settle + micro card-stock weight
    this.playFoleyStack({
      bus: "foil",
      startAt: tHit,
      earlyRefSend: 0.14,
      priority: 2,
      effects,
      noiseLayers: [
        {
          color: "white",
          bpFreqStart: 1480,
          bpQ: 1.6,
          gainPeak: 0.235,
          attackSec: 0.003,
          decaySec: 0.04,
          stereoSpread: 0.12,
        },
      ],
      bodyLayers: [
        {
          wave: "sine",
          freqStart: 165,
          freqEnd: 102,
          freqDurSec: 0.032,
          gainPeak: 0.145,
          attackSec: 0.003,
          decaySec: 0.038,
        },
      ],
    });

    this.playSignatureChord(rarity, isNew, tHit, effects, options.compact);
  }

  /**
   * Unified D-major (A4 = 440.00 Hz, 12-TET) wide-voiced zero-roughness multi-track chords (A1-A).
   * Adjacent intervals strictly satisfy delta_f / CBW >= 0.63 (UR omits D5 to avoid 0.27 CBW roughness).
   * Uses bespoke PeriodicWave timbres + stereo unison + FM attacks + ER/Shimmer aux sends while keeping
   * logical VoiceHandles strictly <= 11 per cue (comfortably under MAX_VOICES = 16!).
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
      // NEW N (White card): 4-layer weighty tactile cotton snap + card-stock woody knock + satin settle (1 VoiceHandle)
      // Slight +5ms body offset avoids constructive phase spike with M09 Segment 2 settle, keeping Flip N < Flip R < Flip SR.
      this.playFoleyStack({
        bus: "impactTier12",
        startAt: t0,
        earlyRefSend: 0.18,
        priority: 2,
        effects,
        noiseLayers: [
          {
            color: "white",
            offsetDelaySec: 0.004,
            lpFreq: 2100,
            bpFreqStart: 1180,
            bpQ: 1.5,
            gainPeak: 0.25,
            attackSec: 0.003,
            decaySec: 0.098,
            stereoSpread: 0.12,
          },
          {
            color: "pink",
            offsetDelaySec: 0.01,
            lpFreq: 1550,
            bpFreqStart: 760,
            bpFreqEnd: 440,
            bpQ: 1.15,
            gainPeak: 0.24,
            attackSec: 0.007,
            decaySec: 0.096,
            stereoSpread: 0.16,
          },
        ],
        bodyLayers: [
          {
            wave: "sine",
            offsetDelaySec: 0.006,
            freqStart: 172,
            freqEnd: 92,
            freqDurSec: 0.042,
            gainPeak: 0.24,
            attackSec: 0.004,
            decaySec: 0.092,
          },
          {
            wave: "triangle",
            timbre: "wood",
            offsetDelaySec: 0.01,
            freqStart: 293.66,
            freqEnd: 188,
            freqDurSec: 0.04,
            lpFreq: 980,
            gainPeak: 0.2,
            attackSec: 0.004,
            decaySec: 0.085,
          },
        ],
      });
      return;
    }

    if (rarity === "R") {
      // NEW R: Stereo layered rosewood marimba open D5 fifth (D4 + A4) + FM mallet strike + gentle airy halo (3 voices)
      this.playChord(
        "impactTier12",
        [
          {
            freq: 293.66,
            wave: "triangle",
            timbre: "wood",
            gain: 0.215,
            staggerSec: 0,
            attackSec: 0.006,
            decaySec: 0.26,
            lpStart: 2600,
            lpEnd: 1400,
            pan: -0.14,
            unisonDetuneCents: 4,
            stereoWidth: 0.08,
            fmRatio: 3.0,
            fmIndex: 0.75,
            fmDecaySec: 0.022,
            overtones: [{ ratio: 2.0, gain: 0.18, wave: "sine", decayRatio: 0.45 }],
            earlyRefSend: 0.18,
            shimmerSend: 0.08,
          },
          {
            freq: 440.0,
            wave: "triangle",
            timbre: "wood",
            gain: 0.205,
            staggerSec: 0.028,
            attackSec: 0.006,
            decaySec: 0.27,
            lpStart: 2800,
            lpEnd: 1500,
            pan: 0.14,
            unisonDetuneCents: 4,
            stereoWidth: 0.08,
            fmRatio: 3.0,
            fmIndex: 0.8,
            fmDecaySec: 0.022,
            overtones: [{ ratio: 2.0, gain: 0.2, wave: "sine", decayRatio: 0.45 }],
            earlyRefSend: 0.18,
            shimmerSend: 0.1,
          },
        ],
        t0,
        2,
        effects,
      );
      // Crisp wooden mallet strike + delicate air halo
      this.playFoleyStack({
        bus: "impactTier12",
        startAt: t0,
        earlyRefSend: 0.14,
        shimmerSend: 0.08,
        priority: 1,
        effects,
        noiseLayers: [
          {
            color: "white",
            bpFreqStart: 2100,
            bpQ: 2.4,
            gainPeak: 0.088,
            attackSec: 0.003,
            decaySec: 0.018,
          },
          {
            color: "pink",
            offsetDelaySec: 0.012,
            bpFreqStart: 1800,
            bpFreqEnd: 2800,
            bpQ: 1.8,
            gainPeak: 0.048,
            attackSec: 0.018,
            decaySec: 0.14,
            stereoSpread: 0.16,
          },
        ],
      });
      return;
    }

    if (rarity === "SR") {
      if (!isNew) {
        // Duplicate SR: dignified descending wood/choir fifth A4 -> D4 (<= 220ms, LP 1200 Hz, NO ascending arpeggio)
        this.playChord(
          "impactTier12",
          [
            {
              freq: 440.0,
              wave: "triangle",
              timbre: "wood",
              gain: 0.185,
              staggerSec: 0,
              attackSec: 0.008,
              decaySec: 0.18,
              lpStart: 1200,
              lpEnd: 760,
              pan: 0.08,
              unisonDetuneCents: 3,
              stereoWidth: 0.06,
              fmRatio: 2.0,
              fmIndex: 0.35,
              fmDecaySec: 0.02,
              earlyRefSend: 0.14,
            },
            {
              freq: 293.66,
              wave: "triangle",
              timbre: "choir",
              gain: 0.185,
              staggerSec: 0.045,
              attackSec: 0.008,
              decaySec: 0.17,
              lpStart: 1150,
              lpEnd: 700,
              pan: -0.08,
              unisonDetuneCents: 3,
              stereoWidth: 0.06,
              earlyRefSend: 0.14,
            },
          ],
          t0,
          2,
          effects,
        );
        return;
      }

      // NEW SR: Lush 5-track Dmaj7 arpeggio (Centroid ~1250-1500 Hz, >= 8 dB over M06; 7 voices)
      // Track 1: Soft warm D3 velvet bed (gentle gain so centroid stays sparkling >= 1100 Hz!)
      this.playTone({
        bus: "impactTier12",
        timbre: "choir",
        wave: "sine",
        freqStart: 146.83,
        filterType: "lowpass",
        filterFreqStart: 780,
        gainPeak: 0.08,
        attackSec: 0.018,
        decaySec: 0.42,
        startAt: t0,
        pan: 0,
        earlyRefSend: 0.14,
        priority: 2,
        effects,
      });

      // Tracks 2, 3 & 4: Stereo unison choirWave Dmaj7 core + FM glassWave sparkle attacks + C#6/F#6 crown
      this.playChord(
        "impactTier12",
        [
          {
            freq: 293.66,
            wave: "triangle",
            timbre: "choir",
            gain: 0.16,
            staggerSec: 0,
            attackSec: 0.009,
            decaySec: 0.45,
            lpStart: 3200,
            lpEnd: 1700,
            pan: -0.22,
            unisonDetuneCents: 6,
            stereoWidth: 0.14,
            fmRatio: 2.0,
            fmIndex: 0.85,
            fmDecaySec: 0.05,
            overtones: [{ ratio: 2.0, gain: 0.24, timbre: "glass", decayRatio: 0.55 }],
            earlyRefSend: 0.2,
            shimmerSend: 0.16,
          },
          {
            freq: 369.99,
            wave: "triangle",
            timbre: "choir",
            gain: 0.155,
            staggerSec: 0.034,
            attackSec: 0.009,
            decaySec: 0.45,
            lpStart: 3400,
            lpEnd: 1850,
            pan: -0.07,
            unisonDetuneCents: 6,
            stereoWidth: 0.14,
            fmRatio: 2.0,
            fmIndex: 0.88,
            fmDecaySec: 0.05,
            overtones: [{ ratio: 2.0, gain: 0.24, timbre: "glass", decayRatio: 0.55 }],
            earlyRefSend: 0.2,
            shimmerSend: 0.16,
          },
          {
            freq: 440.0,
            wave: "triangle",
            timbre: "choir",
            gain: 0.165,
            staggerSec: 0.068,
            attackSec: 0.009,
            decaySec: 0.46,
            lpStart: 3600,
            lpEnd: 2000,
            pan: 0.08,
            unisonDetuneCents: 6,
            stereoWidth: 0.14,
            fmRatio: 2.0,
            fmIndex: 0.9,
            fmDecaySec: 0.05,
            overtones: [{ ratio: 2.0, gain: 0.26, timbre: "glass", decayRatio: 0.55 }],
            earlyRefSend: 0.22,
            shimmerSend: 0.18,
          },
          {
            freq: 554.37,
            wave: "triangle",
            timbre: "glass",
            gain: 0.17,
            staggerSec: 0.102,
            attackSec: 0.009,
            decaySec: 0.48,
            lpStart: 3900,
            lpEnd: 2200,
            pan: 0.22,
            unisonDetuneCents: 6,
            stereoWidth: 0.16,
            fmRatio: 2.0,
            fmIndex: 0.95,
            fmDecaySec: 0.055,
            overtones: [{ ratio: 2.0, gain: 0.26, timbre: "prism", decayRatio: 0.6 }],
            earlyRefSend: 0.24,
            shimmerSend: 0.22,
          },
          // C#6 & F#6 crystalline celesta/prism sparkle crown
          {
            freq: 1108.73,
            wave: "sine",
            timbre: "glass",
            gain: 0.115,
            staggerSec: 0.082,
            attackSec: 0.008,
            decaySec: 0.42,
            lpStart: 5000,
            pan: 0.26,
            unisonDetuneCents: 5,
            stereoWidth: 0.16,
            fmRatio: 2.0,
            fmIndex: 0.72,
            fmDecaySec: 0.045,
            earlyRefSend: 0.24,
            shimmerSend: 0.24,
          },
          {
            freq: 1479.98,
            wave: "sine",
            timbre: "prism",
            gain: 0.082,
            staggerSec: 0.11,
            attackSec: 0.008,
            decaySec: 0.38,
            lpStart: 5400,
            pan: -0.26,
            fmRatio: 2.0,
            fmIndex: 0.6,
            fmDecaySec: 0.04,
            earlyRefSend: 0.24,
            shimmerSend: 0.28,
          },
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
      // NEW SSR / Dup SSR: 6-track heroic brass Dmaj9 ensemble (8 voices NEW / 6 voices Dup)
      const st = compact ? 0.02 : 0.032;
      const dec = !isNew ? 0.48 : compact ? 0.56 : 0.74;
      const boost = isNew ? 1.55 : 1.05;

      // Track 1: Centered D2 + D3 sub-foundation punch (NEW SSR)
      if (isNew) {
        this.playTone({
          bus: targetBus,
          wave: "sine",
          freqStart: 73.42, // D2
          gainPeak: 0.26,
          attackSec: 0.012,
          decaySec: dec * 0.9,
          startAt: t0,
          pan: 0,
          filterType: "lowpass",
          filterFreqStart: 380,
          overtones: [{ ratio: 2.0, gain: 0.34, wave: "triangle", pan: 0 }],
          earlyRefSend: 0.14,
          priority: 4,
          effects,
        });
      }

      // Tracks 2–4: Wide stereo unison brassWave horn choir (D3, A3, D4, F#4) + FM celesta/lip crest (C#5, E5)
      const notes: ChordNoteSpec[] = [
        {
          freq: 146.83,
          wave: "sawtooth",
          timbre: "brass",
          gain: 0.155 * boost,
          staggerSec: 0,
          attackSec: 0.014,
          decaySec: dec,
          lpStart: 480,
          lpPeak: 3300,
          lpPeakAt: 0.048,
          lpEnd: 1450,
          filterQ: 2.0,
          pan: -0.36,
          unisonDetuneCents: 9,
          stereoWidth: 0.22,
          fmRatio: 1.0,
          fmIndex: 0.7,
          fmDecaySec: 0.045,
          earlyRefSend: 0.28,
          shimmerSend: isNew ? 0.16 : 0.06,
        },
        {
          freq: 220.0,
          wave: "sawtooth",
          timbre: "brass",
          gain: 0.145 * boost,
          staggerSec: st,
          attackSec: 0.014,
          decaySec: dec,
          lpStart: 480,
          lpPeak: 3300,
          lpPeakAt: 0.048,
          lpEnd: 1450,
          filterQ: 2.0,
          pan: -0.2,
          unisonDetuneCents: 9,
          stereoWidth: 0.22,
          fmRatio: 1.0,
          fmIndex: 0.7,
          fmDecaySec: 0.045,
          earlyRefSend: 0.28,
          shimmerSend: isNew ? 0.18 : 0.06,
        },
        {
          freq: 293.66,
          wave: "sawtooth",
          timbre: "brass",
          gain: 0.145 * boost,
          staggerSec: st * 2,
          attackSec: 0.014,
          decaySec: dec,
          lpStart: 480,
          lpPeak: 3400,
          lpPeakAt: 0.048,
          lpEnd: 1500,
          filterQ: 2.0,
          pan: 0.02,
          unisonDetuneCents: 9,
          stereoWidth: 0.24,
          fmRatio: 1.0,
          fmIndex: 0.7,
          fmDecaySec: 0.045,
          earlyRefSend: 0.28,
          shimmerSend: isNew ? 0.2 : 0.08,
        },
        {
          freq: 369.99,
          wave: "sawtooth",
          timbre: "brass",
          gain: 0.135 * boost,
          staggerSec: st * 3,
          attackSec: 0.014,
          decaySec: dec,
          lpStart: 480,
          lpPeak: 3500,
          lpPeakAt: 0.048,
          lpEnd: 1550,
          filterQ: 2.0,
          pan: 0.18,
          unisonDetuneCents: 9,
          stereoWidth: 0.24,
          fmRatio: 1.0,
          fmIndex: 0.65,
          fmDecaySec: 0.045,
          earlyRefSend: 0.28,
          shimmerSend: isNew ? 0.22 : 0.08,
        },
        {
          freq: 554.37,
          wave: "triangle",
          timbre: "glass",
          gain: 0.14 * boost,
          staggerSec: st * 4,
          attackSec: 0.012,
          decaySec: dec,
          lpStart: 3800,
          lpEnd: 2200,
          pan: 0.3,
          unisonDetuneCents: 8,
          stereoWidth: 0.22,
          fmRatio: 2.0,
          fmIndex: 1.15,
          fmDecaySec: 0.065,
          overtones: [{ ratio: 2.0, gain: 0.24, timbre: "prism", decayRatio: 0.55 }],
          earlyRefSend: 0.3,
          shimmerSend: isNew ? 0.3 : 0.12,
        },
      ];
      if (isNew) {
        notes.push({
          freq: 659.26,
          wave: "triangle",
          timbre: "glass",
          gain: 0.13 * boost,
          staggerSec: st * 5,
          attackSec: 0.012,
          decaySec: dec,
          lpStart: 4200,
          lpEnd: 2400,
          pan: 0.38,
          unisonDetuneCents: 8,
          stereoWidth: 0.24,
          fmRatio: 2.0,
          fmIndex: 1.25,
          fmDecaySec: 0.07,
          overtones: [
            { ratio: 2.0, gain: 0.24, timbre: "prism", decayRatio: 0.55 },
            { ratio: 1.3348, gain: 0.18, timbre: "glass", decayRatio: 0.5, pan: -0.36 }, // A5 sparkle crest (880 Hz)
          ],
          earlyRefSend: 0.3,
          shimmerSend: 0.34,
        });
      }
      this.playChord(targetBus, notes, t0, 4, effects);

      // Track 5: Golden stereo air halo (NEW SSR only)
      if (isNew && !this.reducedMotion) {
        this.playAirSwell({
          bus: targetBus,
          color: "white",
          startAt: t0 + st * 2,
          attackSec: 0.024,
          decaySec: compact ? 0.26 : 0.38,
          gainPeak: 0.065,
          bpFreqStart: 2200,
          bpFreqEnd: 4200,
          bpQ: 2.2,
          stereoSpread: 0.46,
          concaveRise: false,
          earlyRefSend: 0.24,
          shimmerSend: 0.34,
          priority: 3,
          effects,
        });
      }
      return;
    }

    // UR: Grand 6-track cathedral Dmaj9 waterfall (10 chord voices + 1 air burst = 11 voices <= MAX_VOICES!)
    // Intentionally omits D5 (587.33 Hz) to guarantee Δf/CBW >= 0.63 zero-roughness wide voicing!
    const st = compact ? 0.024 : 0.034;
    const dec = compact ? 1.05 : 1.25;
    const crownDec = isNew ? dec : 0.85;
    const urBoost = isNew ? 1.95 : 1.45;
    const urNotes: ChordNoteSpec[] = [
      // Track 1: Centered D2 + D3 cathedral chest sub-bloom (pan = 0, tight so upper crown sparkles brightest!)
      {
        freq: 73.42,
        wave: "sine",
        gain: 0.17 * urBoost,
        staggerSec: 0,
        attackSec: 0.018,
        decaySec: dec,
        lpStart: 420,
        pan: 0,
        overtones: [
          { ratio: 2.0, gain: 0.28, timbre: "brass", pan: 0, decayRatio: 0.85 },
          { ratio: 3.0, gain: 0.12, wave: "sine", pan: 0, decayRatio: 0.65 },
        ],
        earlyRefSend: 0.14,
      },
      // Track 2: Wide stereo unison brassWave + choirWave chorus (D3 - A4, flare 420 -> 4000 @55ms -> 1650, Q=2.2)
      {
        freq: 146.83,
        wave: "sawtooth",
        timbre: "brass",
        gain: 0.145 * urBoost,
        staggerSec: st,
        attackSec: 0.016,
        decaySec: dec,
        lpStart: 420,
        lpPeak: 4000,
        lpPeakAt: 0.055,
        lpEnd: 1650,
        filterQ: 2.2,
        pan: -0.46,
        unisonDetuneCents: 11,
        stereoWidth: 0.24,
        fmRatio: 1.0,
        fmIndex: 0.78,
        fmDecaySec: 0.052,
        overtones: [{ ratio: 1.0, gain: 0.28, timbre: "choir", detuneCents: -5 }],
        earlyRefSend: 0.3,
        shimmerSend: 0.22,
      },
      {
        freq: 220.0,
        wave: "sawtooth",
        timbre: "brass",
        gain: 0.135 * urBoost,
        staggerSec: st * 2,
        attackSec: 0.016,
        decaySec: dec,
        lpStart: 420,
        lpPeak: 4000,
        lpPeakAt: 0.055,
        lpEnd: 1650,
        filterQ: 2.2,
        pan: -0.32,
        unisonDetuneCents: 11,
        stereoWidth: 0.24,
        fmRatio: 1.0,
        fmIndex: 0.78,
        fmDecaySec: 0.052,
        overtones: [{ ratio: 1.0, gain: 0.28, timbre: "choir", detuneCents: 5 }],
        earlyRefSend: 0.3,
        shimmerSend: 0.24,
      },
      {
        freq: 293.66,
        wave: "sawtooth",
        timbre: "brass",
        gain: 0.135 * urBoost,
        staggerSec: st * 3,
        attackSec: 0.016,
        decaySec: dec,
        lpStart: 420,
        lpPeak: 4000,
        lpPeakAt: 0.055,
        lpEnd: 1650,
        filterQ: 2.2,
        pan: -0.14,
        unisonDetuneCents: 11,
        stereoWidth: 0.26,
        fmRatio: 1.0,
        fmIndex: 0.78,
        fmDecaySec: 0.052,
        overtones: [{ ratio: 1.0, gain: 0.3, timbre: "choir", detuneCents: -4 }],
        earlyRefSend: 0.3,
        shimmerSend: 0.26,
      },
      {
        freq: 369.99,
        wave: "sawtooth",
        timbre: "brass",
        gain: 0.128 * urBoost,
        staggerSec: st * 4,
        attackSec: 0.016,
        decaySec: dec,
        lpStart: 420,
        lpPeak: 4000,
        lpPeakAt: 0.055,
        lpEnd: 1650,
        filterQ: 2.2,
        pan: 0.18,
        unisonDetuneCents: 11,
        stereoWidth: 0.26,
        fmRatio: 1.0,
        fmIndex: 0.75,
        fmDecaySec: 0.052,
        overtones: [{ ratio: 1.0, gain: 0.3, timbre: "choir", detuneCents: 4 }],
        earlyRefSend: 0.3,
        shimmerSend: 0.28,
      },
      {
        freq: 440.0,
        wave: "sawtooth",
        timbre: "brass",
        gain: 0.128 * urBoost,
        staggerSec: st * 5,
        attackSec: 0.016,
        decaySec: dec,
        lpStart: 420,
        lpPeak: 4000,
        lpPeakAt: 0.055,
        lpEnd: 1650,
        filterQ: 2.2,
        pan: 0.36,
        unisonDetuneCents: 11,
        stereoWidth: 0.26,
        fmRatio: 1.0,
        fmIndex: 0.72,
        fmDecaySec: 0.052,
        overtones: [{ ratio: 1.0, gain: 0.3, timbre: "choir", detuneCents: -5 }],
        earlyRefSend: 0.3,
        shimmerSend: 0.3,
      },
      // Track 3: Cascading FM glassWave / prismWave harp arpeggio (C#5 -> E5 -> A5 -> D6, ping-pong ±0.45..±0.55)
      {
        freq: 554.37,
        wave: "triangle",
        timbre: "glass",
        gain: 0.145 * urBoost,
        staggerSec: st * 6,
        attackSec: 0.012,
        decaySec: dec,
        lpStart: 5000,
        lpEnd: 2800,
        pan: -0.46,
        unisonDetuneCents: 9,
        stereoWidth: 0.24,
        fmRatio: 2.0,
        fmIndex: 1.5,
        fmDecaySec: 0.09,
        overtones: [{ ratio: 2.0, gain: 0.28, timbre: "prism", decayRatio: 0.6 }],
        earlyRefSend: 0.32,
        shimmerSend: 0.42,
      },
      {
        freq: 659.26,
        wave: "triangle",
        timbre: "glass",
        gain: 0.14 * urBoost,
        staggerSec: st * 7,
        attackSec: 0.012,
        decaySec: dec,
        lpStart: 5400,
        lpEnd: 3000,
        pan: 0.48,
        unisonDetuneCents: 9,
        stereoWidth: 0.24,
        fmRatio: 3.5,
        fmIndex: 1.25,
        fmDecaySec: 0.08,
        overtones: [{ ratio: 2.0, gain: 0.28, timbre: "prism", decayRatio: 0.6 }],
        earlyRefSend: 0.32,
        shimmerSend: 0.44,
      },
      // Track 4: Brightest cathedral prismWave crystal crown (A5 + D6 + 2x prism overtones, counter-phase AM, ±0.55)
      {
        freq: 880.0,
        wave: "sine",
        timbre: "prism",
        gain: 0.15 * urBoost,
        staggerSec: st * 8,
        attackSec: 0.018,
        decaySec: crownDec,
        lpStart: 6400,
        lpEnd: 3800,
        pan: -0.54,
        unisonDetuneCents: 8,
        stereoWidth: 0.24,
        fmRatio: 2.756,
        fmIndex: 0.95,
        fmDecaySec: 0.08,
        overtones: [{ ratio: 2.0, gain: 0.3, timbre: "prism", decayRatio: 0.55 }],
        amRateHz: 5.5,
        amDepth: 0.16,
        amInvert: false,
        earlyRefSend: 0.34,
        shimmerSend: 0.45,
      },
      {
        freq: 1174.66,
        wave: "sine",
        timbre: "prism",
        gain: 0.15 * urBoost,
        staggerSec: st * 9,
        attackSec: 0.02,
        decaySec: crownDec,
        lpStart: 6600,
        lpEnd: 3800,
        pan: 0.55,
        unisonDetuneCents: 8,
        stereoWidth: 0.24,
        fmRatio: 2.0,
        fmIndex: 1.0,
        fmDecaySec: 0.08,
        overtones: [{ ratio: 2.0, gain: 0.3, timbre: "prism", decayRatio: 0.55 }],
        amRateHz: 5.5,
        amDepth: 0.16,
        amInvert: true,
        earlyRefSend: 0.34,
        shimmerSend: 0.45,
      },
    ];
    this.playChord("impactClimax", urNotes, t0, 4, effects);

    // Track 5: Velvet cathedral air bloom (NEW UR) OR warm prism crystal recast bell A5 (+18ms, Dup UR)
    if (isNew) {
      if (!this.reducedMotion) {
        this.playAirSwell({
          bus: "impactClimax",
          color: "white",
          startAt: t0 + st * 2,
          attackSec: 0.03,
          decaySec: compact ? 0.44 : 0.6,
          gainPeak: 0.15,
          bpFreqStart: 2600,
          bpFreqEnd: 5600,
          bpQ: 2.0,
          highBandStart: 3200,
          highBandEnd: 5800,
          highBandQ: 1.8,
          highBandGain: 0.58,
          stereoSpread: 0.55,
          concaveRise: false,
          earlyRefSend: 0.3,
          shimmerSend: 0.45,
          priority: 3,
          effects,
        });
      }
    } else {
      // Duplicate UR: warm prism crystal bell A5 (+18ms) signaling 1 Prism recast credit
      this.playFmVoice({
        bus: "impactClimax",
        timbre: "prism",
        carrierWave: "sine",
        freqStart: 880.0,
        modRatio: 2.756,
        modIndex: 1.35,
        modDecaySec: 0.085,
        gainPeak: 0.18,
        attackSec: 0.008,
        decaySec: 0.58,
        startAt: t0 + 0.018,
        unisonDetuneCents: 6,
        stereoWidth: 0.28,
        overtones: [{ ratio: 2.0, gain: 0.26, wave: "sine", decayRatio: 0.5 }],
        earlyRefSend: 0.28,
        shimmerSend: 0.45,
        priority: 4,
        effects,
      });
    }
  }

  /** Batch low-rarity stack archive merge sound (3-track luxury folio stack, 160ms, LPF 1.1 kHz, -16 dBFS). */
  playBatchArchiveStack(effects?: EffectController): void {
    const t0 = this.scheduleAt(0, 1);
    this.playFoleyStack({
      bus: "ui",
      startAt: t0,
      earlyRefSend: 0.1,
      priority: 1,
      effects,
      noiseLayers: [
        {
          color: "pink",
          lpFreq: 1080,
          bpFreqStart: 780,
          bpFreqEnd: 410,
          bpQ: 1.15,
          gainPeak: 0.5,
          attackSec: 0.012,
          decaySec: 0.142,
          stereoSpread: 0.14,
        },
        {
          color: "white",
          offsetDelaySec: 0.018,
          lpFreq: 1050,
          bpFreqStart: 920,
          bpFreqEnd: 560,
          bpQ: 1.5,
          gainPeak: 0.2,
          attackSec: 0.006,
          decaySec: 0.064,
        },
      ],
      bodyLayers: [
        {
          wave: "triangle",
          offsetDelaySec: 0.032,
          freqStart: 148,
          freqEnd: 84,
          freqDurSec: 0.052,
          lpFreq: 320,
          gainPeak: 0.34,
          attackSec: 0.008,
          decaySec: 0.076,
        },
      ],
    });
  }
}
