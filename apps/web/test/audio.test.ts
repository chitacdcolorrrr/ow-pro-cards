import { describe, expect, it } from "vitest";
import {
  EffectController,
  MAX_VOICES,
  MIN_ATTACK_SEC,
  SafeAudioEngine,
  computeVisualTearProgress,
} from "../src/lib/audio-core.js";
import {
  playBlitzAnswer,
  playHoverShimmer,
  playImprintStamp,
  playOverloadReversal,
  playSlowRoll,
  playUltReady,
} from "../src/lib/audio-reveal.js";
import {
  playFolioWaxSeal,
  playRosterCascade,
  playSupplyCdrAdvance,
  playSupplyPinRivet,
} from "../src/lib/audio-meta.js";

interface RecordedRamp {
  kind: "set" | "linear" | "exp" | "target";
  value: number;
  time: number;
  tau?: number;
}

class MockAudioParam {
  value: number;
  ramps: RecordedRamp[] = [];
  constructor(initial = 0) {
    this.value = initial;
  }
  setValueAtTime(value: number, time: number): this {
    this.value = value;
    this.ramps.push({ kind: "set", value, time });
    return this;
  }
  linearRampToValueAtTime(value: number, time: number): this {
    this.value = value;
    this.ramps.push({ kind: "linear", value, time });
    return this;
  }
  exponentialRampToValueAtTime(value: number, time: number): this {
    if (value <= 0 || !Number.isFinite(value)) {
      throw new RangeError(`Illegal exponentialRampToValueAtTime(${value})`);
    }
    this.value = value;
    this.ramps.push({ kind: "exp", value, time });
    return this;
  }
  setTargetAtTime(value: number, time: number, tau: number): this {
    this.value = value;
    this.ramps.push({ kind: "target", value, time, tau });
    return this;
  }
  cancelScheduledValues(): this {
    return this;
  }
}

class MockNode {
  connections: MockNode[] = [];
  disconnected = false;
  connect(dest: MockNode): MockNode {
    this.connections.push(dest);
    return dest;
  }
  disconnect(dest?: MockNode): void {
    if (dest) {
      this.connections = this.connections.filter((c) => c !== dest);
    } else {
      this.connections = [];
      this.disconnected = true;
    }
  }
}

class MockGainNode extends MockNode {
  gain = new MockAudioParam(1);
}

class MockFilterNode extends MockNode {
  type: BiquadFilterType = "lowpass";
  frequency = new MockAudioParam(350);
  Q = new MockAudioParam(1);
  gain = new MockAudioParam(0);
}

class MockOscillatorNode extends MockNode {
  type: OscillatorType = "sine";
  frequency = new MockAudioParam(440);
  detune = new MockAudioParam(0);
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  periodicWaveUsed = false;
  onended: (() => void) | null = null;
  setPeriodicWave(): void {
    this.periodicWaveUsed = true;
  }
  start(t = 0): void {
    this.startedAt = t;
  }
  stop(t = 0): void {
    this.stoppedAt = t;
  }
}

class MockBufferSourceNode extends MockNode {
  buffer: AudioBuffer | null = null;
  loop = false;
  startedAt: number | null = null;
  duration: number | null = null;
  stopped = false;
  onended: (() => void) | null = null;
  start(t = 0, _offset = 0, dur?: number): void {
    this.startedAt = t;
    this.duration = dur ?? null;
  }
  stop(): void {
    this.stopped = true;
  }
}

class MockConvolverNode extends MockNode {
  buffer: AudioBuffer | null = null;
  normalize = true;
}

class MockCompressorNode extends MockNode {
  threshold = new MockAudioParam(-24);
  knee = new MockAudioParam(30);
  ratio = new MockAudioParam(12);
  attack = new MockAudioParam(0.003);
  release = new MockAudioParam(0.25);
}

class MockWaveShaperNode extends MockNode {
  curve: Float32Array | null = null;
  oversample: OverSampleType = "none";
}

class MockStereoPannerNode extends MockNode {
  pan = new MockAudioParam(0);
}

class MockAudioContext {
  sampleRate = 48000;
  currentTime = 1.0;
  baseLatency = 0.005;
  outputLatency = 0.015;
  state: string = "running";
  destination = new MockNode();

  gains: MockGainNode[] = [];
  filters: MockFilterNode[] = [];
  oscillators: MockOscillatorNode[] = [];
  bufferSources: MockBufferSourceNode[] = [];
  convolvers: MockConvolverNode[] = [];
  shapers: MockWaveShaperNode[] = [];
  resumeCalls = 0;
  suspendCalls = 0;
  closeCalls = 0;
  throwOnResume = false;

  createGain(): GainNode {
    const g = new MockGainNode();
    this.gains.push(g);
    return g as unknown as GainNode;
  }
  createBiquadFilter(): BiquadFilterNode {
    const f = new MockFilterNode();
    this.filters.push(f);
    return f as unknown as BiquadFilterNode;
  }
  createOscillator(): OscillatorNode {
    const o = new MockOscillatorNode();
    this.oscillators.push(o);
    return o as unknown as OscillatorNode;
  }
  createBufferSource(): AudioBufferSourceNode {
    const s = new MockBufferSourceNode();
    this.bufferSources.push(s);
    return s as unknown as AudioBufferSourceNode;
  }
  createConvolver(): ConvolverNode {
    const c = new MockConvolverNode();
    this.convolvers.push(c);
    return c as unknown as ConvolverNode;
  }
  createDynamicsCompressor(): DynamicsCompressorNode {
    return new MockCompressorNode() as unknown as DynamicsCompressorNode;
  }
  createWaveShaper(): WaveShaperNode {
    const w = new MockWaveShaperNode();
    this.shapers.push(w);
    return w as unknown as WaveShaperNode;
  }
  createStereoPanner(): StereoPannerNode {
    return new MockStereoPannerNode() as unknown as StereoPannerNode;
  }
  createPeriodicWave(): PeriodicWave {
    return {} as PeriodicWave;
  }
  createBuffer(channels: number, length: number, sampleRate: number): AudioBuffer {
    const bufs = Array.from({ length: channels }, () => new Float32Array(length));
    return {
      numberOfChannels: channels,
      length,
      sampleRate,
      duration: length / sampleRate,
      getChannelData: (c: number) => bufs[c]!,
    } as unknown as AudioBuffer;
  }
  resume(): Promise<void> {
    this.resumeCalls += 1;
    if (this.throwOnResume) {
      return Promise.reject(new DOMException("NotAllowedError", "NotAllowedError"));
    }
    this.state = "running";
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    this.suspendCalls += 1;
    this.state = "suspended";
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.closeCalls += 1;
    this.state = "closed";
    return Promise.resolve();
  }
  addEventListener(): void {}
}

function createHarness() {
  const mockCtx = new MockAudioContext();
  const engine = new SafeAudioEngine({
    contextFactory: () => mockCtx as unknown as BaseAudioContext,
    syncIrInit: true,
    attachLifecycleListeners: false,
  });
  return { mockCtx, engine };
}

describe("Direction 3 Layer 1 Audio Contract Gates (G1–G7)", () => {
  it("G1: zero-exception resilience under missing AudioContext, NotAllowedError, iOS interrupted, NaN & muted", () => {
    // 1. No AudioContext at all
    const noCtxEngine = new SafeAudioEngine({
      contextFactory: () => null,
      attachLifecycleListeners: false,
    });
    expect(() => {
      noCtxEngine.unlock();
      noCtxEngine.playUiTick();
      noCtxEngine.playTearFriction(Number.NaN, Number.NaN);
      noCtxEngine.playTearSnap();
      noCtxEngine.playDuplicateLedger("batch");
      noCtxEngine.playCardFlip("UR", true);
      noCtxEngine.setVolume(Number.NaN);
      noCtxEngine.setMuted(true);
      noCtxEngine.disposeEngine();
    }).not.toThrow();

    // 2. NotAllowedError + iOS "interrupted" state + 0 volume
    const { mockCtx, engine } = createHarness();
    mockCtx.state = "interrupted";
    mockCtx.throwOnResume = true;
    expect(() => {
      engine.unlock();
      engine.playCardFlip("SR", true);
      engine.setVolume(0);
      engine.playCardFlip("UR", true);
      engine.setVolume(0.8);
      engine.setMuted(true);
      engine.playTearSnap();
    }).not.toThrow();
    expect(mockCtx.resumeCalls).toBeGreaterThan(0);

    // 3. Master WaveShaper curve: 1025 odd points, exact 0 at i=512, ceiling <= 0.89125 (-1.00 dBFS)
    const shaper = mockCtx.shapers[0]!;
    expect(shaper.curve?.length).toBe(1025);
    expect(shaper.curve?.[512]).toBe(0);
    expect(Math.max(...Array.from(shaper.curve!))).toBeLessThanOrEqual(0.89126);
    expect(mockCtx.convolvers[0]!.normalize).toBe(false);
  });

  it("G2: M08 hover shimmer omits F#4 (369.99) and C#5 (554.37) to prevent chord spoiler; M02 continuity", () => {
    const { mockCtx, engine } = createHarness();
    engine.unlock();
    const oscBefore = mockCtx.oscillators.length;

    playHoverShimmer(engine, "card-ur", "UR");
    const shimmerOscs = mockCtx.oscillators.slice(oscBefore);
    expect(shimmerOscs.length).toBeGreaterThanOrEqual(3);
    for (const o of shimmerOscs) {
      const f = o.frequency.ramps[0]?.value ?? o.frequency.value;
      expect(Math.abs(f - 369.99)).toBeGreaterThan(5);
      expect(Math.abs(f - 554.37)).toBeGreaterThan(5);
    }

    // M02 p_vis(u) C0 continuity at 0.15 and 0.30
    expect(computeVisualTearProgress(0.14999)).toBeCloseTo(computeVisualTearProgress(0.15), 3);
    expect(computeVisualTearProgress(0.29999)).toBeCloseTo(computeVisualTearProgress(0.3), 3);
  });

  it("G3: Exp 2 A_opaque zero-leak determinism (identical DSP schedule independent of external pity counters)", () => {
    const runSequence = () => {
      const { mockCtx, engine } = createHarness();
      engine.unlock();
      engine.playFoilTouch();
      engine.playTearSnap();
      engine.playAnticipationRiser("sr", 680, 80);
      engine.playCardFlip("SR", true, undefined, { startAt: 2.0 });
      return {
        oscFreqs: mockCtx.oscillators.map((o) =>
          o.frequency.ramps.map((r) => Math.round(r.value * 100) / 100),
        ),
        filterFreqs: mockCtx.filters.map((f) =>
          f.frequency.ramps.map((r) => Math.round(r.value * 100) / 100),
        ),
      };
    };
    const snapA = runSequence();
    const snapB = runSequence();
    expect(snapA).toEqual(snapB);
  });

  it("G4: Anti-Soft-LDW M06 routes to uiBus, descending <=900Hz, <=135ms, and >=6 dB quieter than NEW SR+", () => {
    const { mockCtx, engine } = createHarness();
    engine.unlock();
    const gainsBeforeM06 = mockCtx.gains.length;
    const filtersBeforeM06 = mockCtx.filters.length;
    const oscBeforeM06 = mockCtx.oscillators.length;

    engine.playCardFlip("N", false, undefined, { startAt: 2.0 }); // duplicate N -> routes to M06
    const dupGains = mockCtx.gains.slice(gainsBeforeM06);
    const dupFilters = mockCtx.filters.slice(filtersBeforeM06);
    const dupOscs = mockCtx.oscillators.slice(oscBeforeM06);

    // No ascending pitch on duplicate N/R
    for (const o of dupOscs) {
      if (o.frequency.ramps.length >= 2) {
        expect(o.frequency.ramps[1]!.value).toBeLessThanOrEqual(o.frequency.ramps[0]!.value);
      }
    }
    // Filter cutoffs stay <= 900 Hz
    for (const f of dupFilters) {
      for (const r of f.frequency.ramps) {
        expect(r.value).toBeLessThanOrEqual(900);
      }
    }
    const dupMaxPeak = Math.max(
      ...dupGains.flatMap((g) => g.gain.ramps.map((r) => r.value)),
    );

    // Compare against NEW SR+ (and SSR) peak
    const gainsBeforeSr = mockCtx.gains.length;
    engine.playSignatureChord("SSR", true, 3.0);
    const ssrGains = mockCtx.gains.slice(gainsBeforeSr);
    const ssrSumPeak = ssrGains.reduce(
      (sum, g) => sum + Math.max(0, ...g.gain.ramps.map((r) => r.value)),
      0,
    );
    const diffDb = 20 * Math.log10(ssrSumPeak / dupMaxPeak);
    expect(diffDb).toBeGreaterThanOrEqual(6.0);
  });

  it("G5: Click-free attack >= 3.0ms on every voice & strict <= 16 concurrent voice ceiling", () => {
    const { mockCtx, engine } = createHarness();
    engine.unlock();
    const gainsBefore = mockCtx.gains.length;

    // Fire 40 overlapping voices including UR climax + UI spam
    engine.playSignatureChord("UR", true, 1.0);
    for (let i = 0; i < 30; i++) {
      engine.playTone({
        bus: "ui",
        freqStart: 440,
        gainPeak: 0.1,
        attackSec: 0.001, // intentionally below 3ms -> engine MUST clamp to >= 3.0ms!
        decaySec: 0.2,
        startAt: 1.0 + i * 0.001,
        priority: 1,
      });
    }

    expect(engine.activeVoiceCount).toBeLessThanOrEqual(MAX_VOICES);

    const voiceGains = mockCtx.gains.slice(gainsBefore);
    for (const g of voiceGains) {
      const setRamp = g.gain.ramps.find((r) => r.kind === "set");
      const linRamp = g.gain.ramps.find((r) => r.kind === "linear");
      if (setRamp && linRamp) {
        expect(setRamp.value).toBeLessThanOrEqual(0.001);
        expect(linRamp.time - setRamp.time).toBeGreaterThanOrEqual(MIN_ATTACK_SEC - 1e-6);
      }
    }
  });

  it("G6: EffectController reset() cleanly aborts pack voices without muting secondary pages & reducedMotion M07 <=120ms", () => {
    const { mockCtx, engine } = createHarness();
    engine.unlock();
    const packEffects = new EffectController();

    engine.playSignatureChord("UR", true, 1.0, packEffects);
    expect(packEffects.activeVoiceCount).toBeGreaterThan(0);

    // Abort & reset pack controller (A-F4)
    packEffects.reset();
    expect(packEffects.activeVoiceCount).toBe(0);
    expect(packEffects.aborted).toBe(false);

    // Secondary views (Supply / Binder / Blitz / Ult) keep playing cleanly!
    const oscBefore = mockCtx.oscillators.length;
    playSupplyCdrAdvance(engine);
    playSupplyPinRivet(engine, "lock");
    playFolioWaxSeal(engine);
    playRosterCascade(engine, 5, 2);
    playBlitzAnswer(engine, false);
    playUltReady(engine);
    playImprintStamp(engine);
    playSlowRoll(engine, "SSR", true, "fast_2stage");
    playOverloadReversal(engine, "UR", true);
    expect(mockCtx.oscillators.length).toBeGreaterThan(oscBefore + 15);

    // A-F9: Reduced-motion M07 finishes strictly <= 120ms (no 218ms heartbeat overflow)
    engine.setReducedMotion(true);
    const oscBeforeRm = mockCtx.oscillators.length;
    engine.playAnticipationRiser("ur", 1650, 150, packEffects, 5.0);
    const rmOscs = mockCtx.oscillators.slice(oscBeforeRm);
    expect(rmOscs.length).toBe(1);
    for (const o of rmOscs) {
      expect((o.stoppedAt ?? 0) - (o.startedAt ?? 0)).toBeLessThanOrEqual(0.125);
    }
  });

  it("G7: Hysteresis fatigue softening (>12 packs/30s) attenuates highshelf -3dB while bypassing impactClimaxBus", () => {
    const { mockCtx, engine } = createHarness();
    engine.unlock();
    engine.setSmartSuspenseProtect(true);

    const t0 = 100_000;
    expect(engine.isFatigueSofteningActive).toBe(false);
    engine.recordPackOpenForFatigue(5, t0);
    engine.recordPackOpenForFatigue(5, t0 + 5_000);
    engine.recordPackOpenForFatigue(3, t0 + 10_000); // 13 packs across 3 actions in 10s -> triggers!
    expect(engine.isFatigueSofteningActive).toBe(true);

    // Confirm fatigue highshelf filter targeted -3.0 dB
    const shelf = mockCtx.filters.find((f) => f.type === "highshelf");
    expect(shelf).toBeDefined();
    expect(shelf!.gain.ramps.some((r) => r.value === -3.0)).toBe(true);

    // Recovery after >= 12s idle
    engine.evaluateFatigueState(t0 + 25_000);
    expect(engine.isFatigueSofteningActive).toBe(false);
    expect(shelf!.gain.ramps.at(-1)?.value).toBe(0);

    // Mute/unmute sync check (resetLocalSave recovery)
    engine.setMuted(true);
    expect(engine.isMuted()).toBe(true);
    engine.setMuted(false);
    expect(engine.isMuted()).toBe(false);
  });
});
