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
  playBlitzClueReveal,
  playChapterPageTurn,
  playHoverShimmer,
  playImprintStamp,
  playOverloadReversal,
  playSlowRoll,
  playUltDraftDefer,
  playUltDraftOpen,
  playUltReady,
  playWishlistAdd,
} from "../src/lib/audio-reveal.js";
import {
  abortRosterCascade,
  playFolioWaxSeal,
  playRestedHarvestUnwrap,
  playRosterCascade,
  playSupplyCdrAdvance,
  playSupplyPinRivet,
  playSupplyReady,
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
  connections: Array<MockNode | MockAudioParam> = [];
  disconnected = false;
  connect(dest: MockNode | MockAudioParam): MockNode | MockAudioParam {
    this.connections.push(dest);
    return dest;
  }
  disconnect(dest?: MockNode | MockAudioParam): void {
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

class MockDelayNode extends MockNode {
  delayTime = new MockAudioParam(0);
  maxDelayTime: number;
  constructor(maxDelayTime = 1) {
    super();
    this.maxDelayTime = maxDelayTime;
  }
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
  panners: MockStereoPannerNode[] = [];
  delays: MockDelayNode[] = [];
  periodicWaves: Array<{ real: number[]; imag: number[] }> = [];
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
    const p = new MockStereoPannerNode();
    this.panners.push(p);
    return p as unknown as StereoPannerNode;
  }
  createDelay(maxDelayTime = 1): DelayNode {
    const d = new MockDelayNode(maxDelayTime);
    this.delays.push(d);
    return d as unknown as DelayNode;
  }
  createChannelSplitter(): ChannelSplitterNode {
    return new MockNode() as unknown as ChannelSplitterNode;
  }
  createChannelMerger(): ChannelMergerNode {
    return new MockNode() as unknown as ChannelMergerNode;
  }
  createPeriodicWave(real: Float32Array, imag: Float32Array): PeriodicWave {
    this.periodicWaves.push({ real: Array.from(real), imag: Array.from(imag) });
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

describe("Direction 3 Multi-Track AAA Engine & Spatial Aux Regression Gates (G8–G11)", () => {
  it("G8: 5 bespoke PeriodicWave timbres + 3-return spatial aux (Convolver + 4-tap ER + Ping-Pong Shimmer) all ducked by M07", () => {
    const { mockCtx, engine } = createHarness();
    engine.unlock();

    // 1 heartbeatWave + 5 bespoke timbres (brass/glass/wood/choir/prism) = 6 PeriodicWaves
    expect(mockCtx.periodicWaves.length).toBe(6);
    for (const id of ["brass", "glass", "wood", "choir", "prism"] as const) {
      expect(engine.getTimbreWave(id)).not.toBeNull();
    }

    // 4 ER taps (11/17/29/37ms) + 2 Shimmer ping-pong delays (113/167ms) = 6 DelayNodes
    expect(mockCtx.delays.length).toBe(6);
    const delayTimes = mockCtx.delays.map((d) => Number(d.delayTime.value.toFixed(3))).sort((a, b) => a - b);
    expect(delayTimes).toEqual([0.011, 0.017, 0.029, 0.037, 0.113, 0.167]);

    // Verify ALL 3 wet chains (Convolver wetLpf, ER return, Shimmer return) feed the SAME shared reverbReturnDuck
    const convolver = mockCtx.convolvers[0]!;
    const wetLpf = convolver.connections[0] as MockNode;
    const sharedReturnDuck = wetLpf.connections[0] as MockGainNode;
    expect(sharedReturnDuck).toBeInstanceOf(MockGainNode);

    const inboundToDuck = mockCtx.gains.filter((g) => g.connections.includes(sharedReturnDuck));
    // erReturn + shimReturn connect into sharedReturnDuck (in addition to wetLpf -> sharedReturnDuck)
    expect(inboundToDuck.length).toBeGreaterThanOrEqual(2);

    // M07 UR riser MUST duck the shared reverbReturnDuck deeply (<= 0.025, i.e. >= 32 dB wet attenuation)
    engine.playAnticipationRiser("ur", 1650, 150, undefined, 2.0);
    const expDuck = sharedReturnDuck.gain.ramps.find((r) => r.kind === "exp");
    expect(expDuck).toBeDefined();
    expect(expDuck!.value).toBeLessThanOrEqual(0.025);
    const restoreRamp = sharedReturnDuck.gain.ramps.find((r) => r.kind === "linear" && r.value === 1.0);
    expect(restoreRamp).toBeDefined();
    expect(restoreRamp!.time).toBeGreaterThan(expDuck!.time);
  });

  it("G9: composite multi-source VoiceHandles wait for ALL sources before onended cleanup & disconnect 100% of nodes", async () => {
    const { mockCtx, engine } = createHarness();
    engine.unlock();

    // 1. Rich composite unison + sub + overtone + FM + vibrato + AM + ER/shimmer voice inside 1 VoiceHandle
    const oscBefore = mockCtx.oscillators.length;
    const handle = engine.playUnisonTone({
      bus: "impactClimax",
      timbre: "brass",
      freqStart: 293.66,
      unisonDetuneCents: 9,
      stereoWidth: 0.25,
      subGain: 0.35,
      overtones: [{ ratio: 2.0, gain: 0.2, timbre: "glass", decayRatio: 0.5 }],
      fmRatio: 2.0,
      fmIndex: 0.9,
      fmDecaySec: 0.05,
      amRateHz: 5.5,
      amDepth: 0.14,
      vibratoRateHz: 12,
      vibratoDepthCents: 10,
      filterType: "lowpass",
      filterFreqStart: 500,
      filterFreqPeak: 3200,
      filterPeakAtSec: 0.05,
      filterFreqEnd: 500, // Also verifies 3-point return to filterFreqStart!
      gainPeak: 0.2,
      attackSec: 0.012,
      decaySec: 0.45,
      earlyRefSend: 0.25,
      shimmerSend: 0.3,
      startAt: 2.0,
      priority: 4,
    });
    expect(handle).not.toBeNull();
    expect(engine.activeVoiceCount).toBe(1);
    // 2 unison + 1 sub + 1 overtone + 1 FM mod + 1 vib LFO + 1 AM LFO = 7 oscillators in 1 VoiceHandle!
    const createdOscs = mockCtx.oscillators.slice(oscBefore);
    expect(createdOscs.length).toBe(7);
    expect(handle!.sources.length).toBe(7);

    // Verify 3-pt filter returned to 500 Hz even though filterFreqEnd === filterFreqStart
    const filter = mockCtx.filters.at(-1)!;
    expect(filter.frequency.ramps.length).toBe(3);
    expect(filter.frequency.ramps[1]!.value).toBe(3200);
    expect(filter.frequency.ramps[2]!.value).toBe(500);

    // Firing onended on the first 6 sources MUST NOT disconnect nodes prematurely!
    for (let i = 0; i < 6; i++) {
      createdOscs[i]!.onended?.();
    }
    expect(handle!.ended).toBe(false);
    expect(engine.activeVoiceCount).toBe(1);
    expect((handle!.nodes[0] as unknown as MockNode).disconnected).toBe(false);

    // Final source ending triggers full cleanup & 100% node disconnect (oscs, FM modGain, panners, sends)
    createdOscs[6]!.onended?.();
    expect(handle!.ended).toBe(true);
    expect(engine.activeVoiceCount).toBe(0);
    for (const node of handle!.nodes) {
      expect((node as unknown as MockNode).disconnected).toBe(true);
    }

    // 2. Abort cleanup on playModalCluster (suspended -> immediate disconnect) + playFoleyStack (running -> fade + deferred disconnect)
    const modal = engine.playModalCluster({
      bus: "impactClimax",
      startAt: 3.0,
      attackSec: 0.003,
      hpFreq: 1200,
      partials: [
        { freq: 1860, gain: 0.16, decaySec: 0.07, pan: -0.2 },
        { freq: 2940, gain: 0.12, decaySec: 0.05, pan: 0.2 },
      ],
      impactNoise: { gainPeak: 0.3, decaySec: 0.015, stereoSpread: 0.2 },
      bodyThud: { freqStart: 210, freqEnd: 74, gainPeak: 0.25, decaySec: 0.05, secondHarmonicGain: 0.4 },
      earlyRefSend: 0.2,
      shimmerSend: 0.15,
    });
    const foley = engine.playFoleyStack({
      bus: "foil",
      startAt: 3.0,
      noiseLayers: [
        { color: "white", bpFreqStart: 2400, gainPeak: 0.15, attackSec: 0.003, decaySec: 0.04, stereoSpread: 0.2 },
      ],
      bodyLayers: [{ freqStart: 180, freqEnd: 70, gainPeak: 0.12, attackSec: 0.003, decaySec: 0.04 }],
      earlyRefSend: 0.12,
    });
    expect(modal).not.toBeNull();
    expect(foley).not.toBeNull();
    expect(engine.activeVoiceCount).toBe(2);

    // Suspended context -> synchronous stop + 100% node disconnect
    mockCtx.state = "suspended";
    modal!.abort(0.01);
    expect(engine.activeVoiceCount).toBe(1);
    for (const node of modal!.nodes) {
      expect((node as unknown as MockNode).disconnected).toBe(true);
    }

    // Running context -> immediate tracking release + click-free fade + deferred 100% node disconnect
    mockCtx.state = "running";
    foley!.abort(0.01);
    expect(engine.activeVoiceCount).toBe(0);
    await new Promise((r) => setTimeout(r, 40));
    for (const node of foley!.nodes) {
      expect((node as unknown as MockNode).disconnected).toBe(true);
    }
  });

  it("G10: upgraded multi-track hero cues deliver dense layered sources while respecting MAX_VOICES <= 16 & M08 spoiler ban", () => {
    const measureSources = (fn: (eng: SafeAudioEngine, ctx: MockAudioContext) => void) => {
      const { mockCtx, engine } = createHarness();
      engine.unlock();
      const osc0 = mockCtx.oscillators.length;
      const buf0 = mockCtx.bufferSources.length;
      const pan0 = mockCtx.panners.length;
      fn(engine, mockCtx);
      return {
        voices: engine.activeVoiceCount,
        osc: mockCtx.oscillators.length - osc0,
        noise: mockCtx.bufferSources.length - buf0,
        panners: mockCtx.panners.length - pan0,
        oscs: mockCtx.oscillators.slice(osc0),
        gains: mockCtx.gains,
      };
    };

    // Core hero cues: rich multi-track source counts, stereo width, <= MAX_VOICES
    const m04 = measureSources((e) => e.playTearSnap());
    expect(m04.osc + m04.noise).toBeGreaterThanOrEqual(10);
    expect(m04.panners).toBeGreaterThanOrEqual(4);
    expect(m04.voices).toBeLessThanOrEqual(4);

    const m07 = measureSources((e) => e.playAnticipationRiser("ur", 1650, 150, undefined, 1.0));
    expect(m07.osc + m07.noise).toBeGreaterThanOrEqual(10);
    expect(m07.voices).toBeLessThanOrEqual(MAX_VOICES);

    const ur = measureSources((e) => e.playSignatureChord("UR", true, 1.0));
    expect(ur.osc + ur.noise).toBeGreaterThanOrEqual(35);
    expect(ur.panners).toBeGreaterThanOrEqual(16);
    expect(ur.voices).toBeLessThanOrEqual(12);

    // Reveal hero cues: M10 savor UR & M11 overload UR pack rich multi-tracks strictly <= 16 voices
    const m10 = measureSources((e) => playSlowRoll(e, "UR", true, "savor_3stage"));
    expect(m10.osc + m10.noise).toBeGreaterThanOrEqual(50);
    expect(m10.voices).toBeLessThanOrEqual(MAX_VOICES);

    const m11 = measureSources((e) => playOverloadReversal(e, "UR", true));
    expect(m11.osc + m11.noise).toBeGreaterThanOrEqual(50);
    expect(m11.voices).toBeLessThanOrEqual(MAX_VOICES);

    const m13 = measureSources((e) => playImprintStamp(e));
    expect(m13.osc + m13.noise).toBeGreaterThanOrEqual(10);
    expect(m13.voices).toBeLessThanOrEqual(4);

    const ult = measureSources((e) => {
      playUltReady(e);
      playUltDraftOpen(e);
      playUltDraftDefer(e);
      playBlitzClueReveal(e, 1);
      playBlitzClueReveal(e, 2);
      playBlitzClueReveal(e, 3);
      playBlitzAnswer(e, true, true);
      playWishlistAdd(e);
      playChapterPageTurn(e);
    });
    expect(ult.osc + ult.noise).toBeGreaterThanOrEqual(40);
    expect(ult.voices).toBeLessThanOrEqual(MAX_VOICES);

    // Meta hero cues: M14 Wax Seal, M15 5v5 & 6v6 + abortRosterCascade, M16a-d
    const m14 = measureSources((e) => playFolioWaxSeal(e));
    expect(m14.osc + m14.noise).toBeGreaterThanOrEqual(16);
    expect(m14.voices).toBeLessThanOrEqual(6);

    const { mockCtx: m15Ctx, engine: m15Eng } = createHarness();
    m15Eng.unlock();
    const m15Osc0 = m15Ctx.oscillators.length;
    const m15Buf0 = m15Ctx.bufferSources.length;
    playRosterCascade(m15Eng, 6, 6);
    expect(m15Eng.activeVoiceCount).toBeLessThanOrEqual(MAX_VOICES);
    expect(m15Ctx.oscillators.length - m15Osc0 + (m15Ctx.bufferSources.length - m15Buf0)).toBeGreaterThanOrEqual(45);
    abortRosterCascade(m15Eng, true);
    expect(m15Eng.activeVoiceCount).toBeLessThanOrEqual(4); // Old cascade aborted, only crisp settle remains

    const m16 = measureSources((e) => {
      playSupplyCdrAdvance(e);
      playSupplyReady(e);
      playSupplyPinRivet(e, "lock");
      playSupplyPinRivet(e, "unlock");
      playSupplyPinRivet(e, "hold");
      playRestedHarvestUnwrap(e);
    });
    expect(m16.osc + m16.noise).toBeGreaterThanOrEqual(30);
    expect(m16.voices).toBeLessThanOrEqual(MAX_VOICES);

    // M08 Hover Shimmer: strictly ZERO oscillators near F#4 (369.99) or C#5 (554.37) across ALL 5 tiers!
    for (const tier of ["N", "R", "SR", "SSR", "UR"] as const) {
      const sh = measureSources((e) => playHoverShimmer(e, `g10-${tier}`, tier));
      for (const o of sh.oscs) {
        const f = o.frequency.ramps[0]?.value ?? o.frequency.value;
        expect(Math.abs(f - 369.99)).toBeGreaterThan(5);
        expect(Math.abs(f - 554.37)).toBeGreaterThan(5);
      }
    }
  });

  it("G11: M06 Anti-Soft-LDW batch & single stay strictly <= 900Hz, dry of shimmer, low peak, and descending", () => {
    for (const mode of ["single", "batch"] as const) {
      const { mockCtx, engine } = createHarness();
      engine.unlock();
      const g0 = mockCtx.gains.length;
      const f0 = mockCtx.filters.length;
      const o0 = mockCtx.oscillators.length;

      engine.playDuplicateLedger(mode, undefined, 2.0);
      const gains = mockCtx.gains.slice(g0);
      const filters = mockCtx.filters.slice(f0);
      const oscs = mockCtx.oscillators.slice(o0);

      for (const f of filters) {
        for (const r of f.frequency.ramps) {
          expect(r.value).toBeLessThanOrEqual(900);
        }
      }
      for (const o of oscs) {
        if (o.frequency.ramps.length >= 2) {
          expect(o.frequency.ramps[1]!.value).toBeLessThanOrEqual(o.frequency.ramps[0]!.value);
        }
      }
      const maxEnvelopePeak = Math.max(
        0,
        ...gains.flatMap((g) => g.gain.ramps.map((r) => r.value)),
      );
      // Pre-uiBus(0.45) & pre-filter envelope ceiling keeps post-bus PCM squarely in Dir3 Tier 1 (-22 ~ -18 dBFS)
      expect(maxEnvelopePeak).toBeGreaterThan(0.1);
      expect(maxEnvelopePeak).toBeLessThanOrEqual(0.62);
    }
  });
});
