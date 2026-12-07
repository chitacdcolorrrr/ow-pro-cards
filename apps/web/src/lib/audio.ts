import type { Rarity } from "@ow-pro-cards/core";

/**
 * EffectController: deterministic lifecycle guard for all timers, rAF loops,
 * and active Web Audio nodes. Calling dispose() on unmount or route leave
 * guarantees zero ghost sounds or stale timer redirects.
 */
export class EffectController {
  private ac = new AbortController();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private rafIds = new Set<number>();
  private audioNodes = new Set<AudioNode>();

  get signal(): AbortSignal {
    return this.ac.signal;
  }

  get aborted(): boolean {
    return this.ac.signal.aborted;
  }

  schedule(fn: () => void, ms: number): ReturnType<typeof setTimeout> | null {
    if (this.ac.signal.aborted) return null;
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (!this.ac.signal.aborted) {
        fn();
      }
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
      if (!this.ac.signal.aborted) {
        fn(ts);
      }
    });
    this.rafIds.add(id);
    return id;
  }

  trackAudio(node: AudioNode): void {
    if (this.ac.signal.aborted) {
      this.stopNode(node);
      return;
    }
    this.audioNodes.add(node);
  }

  private stopNode(node: AudioNode): void {
    try {
      const sched = node as AudioScheduledSourceNode;
      if (typeof sched.stop === "function") {
        sched.stop();
      }
    } catch {
      // Ignore already-stopped nodes
    }
    try {
      node.disconnect();
    } catch {
      // Ignore already-disconnected nodes
    }
  }

  dispose(): void {
    if (!this.ac.signal.aborted) {
      this.ac.abort();
    }
    for (const t of this.timers) {
      clearTimeout(t);
    }
    this.timers.clear();

    if (typeof cancelAnimationFrame !== "undefined") {
      for (const r of this.rafIds) {
        cancelAnimationFrame(r);
      }
    }
    this.rafIds.clear();

    for (const node of this.audioNodes) {
      this.stopNode(node);
    }
    this.audioNodes.clear();
  }

  /** Reset controller after dispose() for a new pack opening cycle. */
  reset(): void {
    this.dispose();
    this.ac = new AbortController();
  }
}

/**
 * Procedural 4-module Web Audio DSP synthesizer (zero external audio files,
 * 100% try/catch safe silent fallback if AudioContext is blocked or unavailable):
 * - Mix chain: 4 sub-buses -> DynamicsCompressor (-14 dBFS, 4:1) -> procedural reverb -> MasterGain
 * 1. Tear drag friction (bandpass white noise 1.4 -> 4.8 kHz + >=45% 18ms air snap)
 * 2. Rarity anticipation riser (harmonic sweep + 55 Hz heartbeat for SSR/UR)
 * 3. Pre-reveal silence contrast (SR 80ms / SSR 110ms / UR 150ms dip to -60 dB)
 * 4. Five-tier reveal chords (N / R / SR / SSR / UR)
 */
export class SafeAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private foilBus: GainNode | null = null;
  private riserBus: GainNode | null = null;
  private impactBus: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastFrictionAt = 0;

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(
          muted ? 0.0001 : 0.72,
          this.ctx.currentTime,
          0.02,
        );
      }
    } catch {
      // Safe no-op
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === "undefined") return null;

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 12;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.14;

        const master = ctx.createGain();
        master.gain.value = this.muted ? 0.0001 : 0.72;

        // Lightweight procedural reverb tail (1.4s decay)
        const reverb = ctx.createConvolver();
        reverb.buffer = this.createImpulseResponse(ctx, 1.4, 2.8);
        const wetGain = ctx.createGain();
        wetGain.gain.value = 0.16;

        const dryGain = ctx.createGain();
        dryGain.gain.value = 0.88;

        compressor.connect(dryGain);
        compressor.connect(reverb);
        reverb.connect(wetGain);
        dryGain.connect(master);
        wetGain.connect(master);
        master.connect(ctx.destination);

        const foil = ctx.createGain();
        foil.gain.value = 0.55;
        foil.connect(compressor);

        const riser = ctx.createGain();
        riser.gain.value = 0.5;
        riser.connect(compressor);

        const impact = ctx.createGain();
        impact.gain.value = 0.85;
        impact.connect(compressor);

        const ui = ctx.createGain();
        ui.gain.value = 0.45;
        ui.connect(compressor);

        this.ctx = ctx;
        this.masterGain = master;
        this.foilBus = foil;
        this.riserBus = riser;
        this.impactBus = impact;
        this.uiBus = ui;
        this.noiseBuffer = this.createWhiteNoiseBuffer(ctx, 0.6);
      }

      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createImpulseResponse(
    ctx: AudioContext,
    durationSec: number,
    decay: number,
  ): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        channel[i] = (Math.random() * 2 - 1) * env * 0.4;
      }
    }
    return impulse;
  }

  /** Subtle UI tap click */
  playUiTick(effects?: EffectController): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.uiBus) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(this.uiBus);
      effects?.trackAudio(osc);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch {
      // Safe silent fallback
    }
  }

  /** Module 1A: Foil tear friction grain (bandpass white noise 1.4 -> 4.8 kHz) */
  playTearFriction(progress: number, effects?: EffectController): void {
    try {
      const nowPerf = typeof performance !== "undefined" ? performance.now() : Date.now();
      if (nowPerf - this.lastFrictionAt < 42) return;
      this.lastFrictionAt = nowPerf;

      const ctx = this.ensureContext();
      if (!ctx || !this.foilBus || !this.noiseBuffer) return;
      const now = ctx.currentTime;
      const clamped = Math.min(1, Math.max(0, progress));

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1400 + clamped * 3400, now);
      filter.Q.value = 2.8;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18 + clamped * 0.16, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.foilBus);
      effects?.trackAudio(src);
      src.start(now, Math.random() * 0.25, 0.06);
    } catch {
      // Safe silent fallback
    }
  }

  /** Module 1B: >=45% Foil snap pop (18ms air burst) */
  playTearSnap(effects?: EffectController): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.foilBus || !this.noiseBuffer) return;
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(2200, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.5, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.foilBus);
      effects?.trackAudio(src);
      src.start(now, 0, 0.025);

      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(180, now);
      thump.frequency.exponentialRampToValueAtTime(62, now + 0.06);
      thumpGain.gain.setValueAtTime(0.28, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      thump.connect(thumpGain);
      thumpGain.connect(this.foilBus);
      effects?.trackAudio(thump);
      thump.start(now);
      thump.stop(now + 0.075);
    } catch {
      // Safe silent fallback
    }
  }

  /**
   * Module 2 & 3: Rarity anticipation riser + 55 Hz heartbeat (SSR/UR)
   * + pre-reveal silence contrast dip (-60 dB) before card impact.
   */
  playAnticipationRiser(
    rarity: Rarity,
    durationMs: number,
    silenceMs: number,
    effects?: EffectController,
  ): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.riserBus) return;
      const now = ctx.currentTime;
      const activeSec = Math.max(0.08, (durationMs - silenceMs) / 1000);

      const startFreq: Record<Rarity, number> = {
        N: 220,
        R: 260,
        SR: 310,
        SSR: 330,
        UR: 360,
      };
      const endFreq: Record<Rarity, number> = {
        N: 310,
        R: 480,
        SR: 660,
        SSR: 880,
        UR: 1180,
      };

      const osc = ctx.createOscillator();
      osc.type = rarity === "UR" || rarity === "SSR" ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(startFreq[rarity], now);
      osc.frequency.exponentialRampToValueAtTime(endFreq[rarity], now + activeSec);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(
        rarity === "UR" ? 4200 : 2400,
        now + activeSec,
      );

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(
        rarity === "UR" ? 0.3 : rarity === "SSR" ? 0.25 : 0.18,
        now + activeSec * 0.88,
      );
      // Module 3: sudden drop to -60 dB entering silence window
      gain.gain.exponentialRampToValueAtTime(0.001, now + activeSec + 0.015);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.riserBus);
      effects?.trackAudio(osc);
      osc.start(now);
      osc.stop(now + activeSec + 0.02);

      // 55 Hz heartbeat pulse for SSR / UR
      if (rarity === "SSR" || rarity === "UR") {
        const pulses = rarity === "UR" ? 3 : 2;
        for (let i = 0; i < pulses; i++) {
          const t = now + (activeSec / (pulses + 0.5)) * i;
          const hb = ctx.createOscillator();
          const hbGain = ctx.createGain();
          hb.type = "sine";
          hb.frequency.setValueAtTime(55, t);
          hb.frequency.exponentialRampToValueAtTime(38, t + 0.12);
          hbGain.gain.setValueAtTime(0.001, t);
          hbGain.gain.linearRampToValueAtTime(0.36, t + 0.02);
          hbGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
          hb.connect(hbGain);
          hbGain.connect(this.riserBus);
          effects?.trackAudio(hb);
          hb.start(t);
          hb.stop(t + 0.15);
        }
      }
    } catch {
      // Safe silent fallback
    }
  }

  /** Module 4: 5-tier signature reveal chord (N / R / SR / SSR / UR) */
  playRevealChord(rarity: Rarity, effects?: EffectController): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.impactBus) return;
      const now = ctx.currentTime;

      const chords: Record<Rarity, { notes: number[]; stagger: number; dur: number; wave: OscillatorType }> = {
        N: { notes: [261.63], stagger: 0, dur: 0.14, wave: "triangle" },
        R: { notes: [293.66, 440.0], stagger: 0.03, dur: 0.24, wave: "triangle" },
        SR: { notes: [329.63, 415.3, 493.88, 622.25], stagger: 0.045, dur: 0.42, wave: "triangle" },
        SSR: { notes: [261.63, 329.63, 392.0, 493.88, 587.33], stagger: 0.04, dur: 0.62, wave: "sawtooth" },
        UR: {
          notes: [261.63, 329.63, 392.0, 493.88, 587.33, 783.99, 1046.5],
          stagger: 0.038,
          dur: 0.95,
          wave: "sawtooth",
        },
      };

      const spec = chords[rarity];
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(rarity === "UR" ? 5600 : rarity === "SSR" ? 3400 : 2200, now);
      lp.connect(this.impactBus);

      spec.notes.forEach((freq, idx) => {
        const t = now + idx * spec.stagger;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = spec.wave;
        osc.frequency.setValueAtTime(freq, t);

        const peak = 0.24 / Math.sqrt(spec.notes.length);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(peak, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t + spec.dur);

        osc.connect(gain);
        gain.connect(lp);
        effects?.trackAudio(osc);
        osc.start(t);
        osc.stop(t + spec.dur + 0.02);
      });
    } catch {
      // Safe silent fallback
    }
  }
}
