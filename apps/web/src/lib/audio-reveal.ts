import type { Rarity } from "@ow-pro-cards/core";
import type {
  ChordNoteSpec,
  EffectController,
  OvertoneSpec,
  SafeAudioEngine,
  VoiceHandle,
} from "./audio-core.js";

let activeShimmerVoices: VoiceHandle[] = [];
const shimmerCooldownByCard = new Map<string, number>();

/**
 * M08: 5-tier card-back hover/focus/long-press pure-timbre shimmer (A1-A).
 * Strictly omits F#4 (369.99 Hz, major 3rd) and C#5 (554.37 Hz, major 7th) — and all F#/C#
 * octaves/modulators — so it NEVER spoils the full Dmaj7/Dmaj9 reveal chord (G2).
 * Stays calm in uiBus (-28 ~ -20 dBFS), 600ms per-card cooldown, 30ms cross-card fadeout.
 */
export function playHoverShimmer(
  engine: SafeAudioEngine,
  cardKey: string,
  rarity: Rarity,
  effects?: EffectController,
): void {
  const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
  const last = shimmerCooldownByCard.get(cardKey);
  if (last !== undefined && nowMs - last < 600) return;
  shimmerCooldownByCard.set(cardKey, nowMs);

  // Fade out previous card's shimmer in 30ms (concurrency = 1 card)
  for (const v of activeShimmerVoices) v.abort(0.03);
  activeShimmerVoices = [];

  const t0 = engine.scheduleAt(0, 1);
  const push = (h: VoiceHandle | null) => {
    if (h) activeShimmerVoices.push(h);
  };

  if (rarity === "N") {
    // Velvety dual-band parchment breath + ultra-soft air lift (~780 Hz centroid, balanced ~ -30 dBFS @v0.8)
    push(
      engine.playFoleyStack({
        bus: "ui",
        startAt: t0,
        earlyRefSend: 0.08,
        priority: 1,
        effects,
        noiseLayers: [
          {
            color: "pink",
            bpFreqStart: 620,
            bpFreqEnd: 840,
            bpQ: 1.05,
            lpFreq: 1450,
            gainPeak: 1.05,
            attackSec: 0.045,
            decaySec: 0.15,
            stereoSpread: 0.14,
          },
          {
            color: "pink",
            offsetDelaySec: 0.014,
            bpFreqStart: 1080,
            bpFreqEnd: 1340,
            bpQ: 1.5,
            lpFreq: 1750,
            gainPeak: 0.52,
            attackSec: 0.048,
            decaySec: 0.13,
            stereoSpread: 0.18,
          },
        ],
      }),
    );
    return;
  }

  if (rarity === "R") {
    // Warm D4 choir/sine harmonic + delicate brushed air filament (-26 dBFS tier)
    push(
      engine.playTone({
        bus: "ui",
        wave: "sine",
        timbre: "choir",
        freqStart: 293.66, // D4
        filterType: "lowpass",
        filterFreqStart: 1200,
        filterFreqEnd: 920,
        gainPeak: 0.084,
        attackSec: 0.045,
        decaySec: 0.185,
        startAt: t0,
        overtones: [{ ratio: 2.0, gain: 0.16, wave: "sine", decayRatio: 0.65 }], // D5 (587.33)
        earlyRefSend: 0.08,
        priority: 1,
        effects,
      }),
    );
    push(
      engine.playNoise({
        bus: "ui",
        color: "white",
        bpFreqStart: 1200,
        bpFreqEnd: 1580,
        bpQ: 2.4,
        lpFreq: 2600,
        gainPeak: 0.08,
        attackSec: 0.048,
        decaySec: 0.155,
        startAt: t0,
        stereoSpread: 0.14,
        earlyRefSend: 0.06,
        priority: 1,
        effects,
      }),
    );
    return;
  }

  if (rarity === "SR") {
    // Stereo-panned gently-beating open fifth D4 + A4 (4 Hz 12% counter-phase AM) + high air halo (-24 dBFS tier)
    push(
      engine.playUnisonTone({
        bus: "ui",
        wave: "triangle",
        timbre: "choir",
        freqStart: 293.66, // D4
        unisonDetuneCents: 5,
        stereoWidth: 0.12,
        pan: -0.16,
        filterType: "lowpass",
        filterFreqStart: 1500,
        filterFreqEnd: 1850,
        gainPeak: 0.074,
        attackSec: 0.055,
        decaySec: 0.24,
        startAt: t0,
        amRateHz: 4.0,
        amDepth: 0.12,
        amInvert: false,
        earlyRefSend: 0.12,
        priority: 1,
        effects,
      }),
    );
    push(
      engine.playUnisonTone({
        bus: "ui",
        wave: "triangle",
        timbre: "glass",
        freqStart: 440.0, // A4
        unisonDetuneCents: 5,
        stereoWidth: 0.12,
        pan: 0.16,
        filterType: "lowpass",
        filterFreqStart: 1900,
        filterFreqEnd: 2200,
        gainPeak: 0.068,
        attackSec: 0.058,
        decaySec: 0.24,
        startAt: t0,
        amRateHz: 4.0,
        amDepth: 0.12,
        amInvert: true,
        overtones: [{ ratio: 2.0, gain: 0.14, wave: "sine", decayRatio: 0.6 }], // A5 (880)
        earlyRefSend: 0.14,
        shimmerSend: 0.08,
        priority: 1,
        effects,
      }),
    );
    push(
      engine.playNoise({
        bus: "ui",
        color: "white",
        bpFreqStart: 1900,
        bpFreqEnd: 2600,
        bpQ: 2.8,
        lpFreq: 3400,
        gainPeak: 0.072,
        attackSec: 0.055,
        decaySec: 0.21,
        startAt: t0,
        stereoSpread: 0.22,
        earlyRefSend: 0.08,
        priority: 1,
        effects,
      }),
    );
    return;
  }

  if (rarity === "SSR") {
    // Warm golden stacked fifths D4 + A4 + E5 (5.5 Hz AM) + metallic overtone glimmer + harmonic mist (-22 dBFS tier)
    push(
      engine.playUnisonTone({
        bus: "ui",
        wave: "triangle",
        timbre: "choir",
        freqStart: 293.66, // D4
        unisonDetuneCents: 6,
        stereoWidth: 0.14,
        pan: -0.22,
        filterType: "lowpass",
        filterFreqStart: 2200,
        filterFreqEnd: 2600,
        gainPeak: 0.078,
        attackSec: 0.06,
        decaySec: 0.29,
        startAt: t0,
        amRateHz: 5.5,
        amDepth: 0.13,
        amInvert: false,
        earlyRefSend: 0.16,
        shimmerSend: 0.12,
        priority: 2,
        effects,
      }),
    );
    push(
      engine.playUnisonTone({
        bus: "ui",
        wave: "triangle",
        timbre: "choir",
        freqStart: 440.0, // A4
        unisonDetuneCents: 6,
        stereoWidth: 0.16,
        pan: 0.06,
        filterType: "lowpass",
        filterFreqStart: 2400,
        filterFreqEnd: 2800,
        gainPeak: 0.074,
        attackSec: 0.062,
        decaySec: 0.29,
        startAt: t0,
        amRateHz: 5.5,
        amDepth: 0.13,
        amInvert: true,
        earlyRefSend: 0.16,
        shimmerSend: 0.14,
        priority: 2,
        effects,
      }),
    );
    push(
      engine.playFmVoice({
        bus: "ui",
        timbre: "glass",
        carrierWave: "triangle",
        freqStart: 659.26, // E5 (mod 2x = 1318.52 E6, strictly safe from F#4/C#5)
        modRatio: 2.0,
        modIndex: 0.45,
        modDecaySec: 0.09,
        unisonDetuneCents: 5,
        stereoWidth: 0.14,
        pan: 0.24,
        filterType: "lowpass",
        filterFreqStart: 3000,
        gainPeak: 0.068,
        attackSec: 0.064,
        decaySec: 0.28,
        startAt: t0,
        amRateHz: 5.5,
        amDepth: 0.12,
        amInvert: false,
        earlyRefSend: 0.18,
        shimmerSend: 0.18,
        priority: 2,
        effects,
      }),
    );
    push(
      engine.playNoise({
        bus: "ui",
        color: "white",
        bpFreqStart: 2400,
        bpFreqEnd: 3200,
        bpQ: 3.4,
        lpFreq: 4200,
        gainPeak: 0.074,
        attackSec: 0.06,
        decaySec: 0.25,
        startAt: t0,
        stereoSpread: 0.28,
        earlyRefSend: 0.1,
        shimmerSend: 0.12,
        priority: 1,
        effects,
      }),
    );
    return;
  }

  // UR: Prismatic stacked fifths + octave D4 + A4 + E5 + D6 with counter-phase 7 Hz stereo AM
  // + delicate 3.6 kHz crystal filament & airy harmonic mist (-20 dBFS calm cap, zero F#4/C#5 spoiler)
  push(
    engine.playUnisonTone({
      bus: "ui",
      wave: "sine",
      timbre: "choir",
      freqStart: 293.66, // D4
      unisonDetuneCents: 7,
      stereoWidth: 0.16,
      pan: -0.28,
      filterType: "lowpass",
      filterFreqStart: 2800,
      filterFreqEnd: 3400,
      gainPeak: 0.082,
      attackSec: 0.068,
      decaySec: 0.34,
      startAt: t0,
      amRateHz: 7.0,
      amDepth: 0.14,
      amInvert: false,
      earlyRefSend: 0.18,
      shimmerSend: 0.16,
      priority: 2,
      effects,
    }),
  );
  push(
    engine.playUnisonTone({
      bus: "ui",
      wave: "sine",
      timbre: "glass",
      freqStart: 440.0, // A4
      unisonDetuneCents: 7,
      stereoWidth: 0.16,
      pan: 0.28,
      filterType: "lowpass",
      filterFreqStart: 3200,
      filterFreqEnd: 3800,
      gainPeak: 0.078,
      attackSec: 0.068,
      decaySec: 0.34,
      startAt: t0,
      amRateHz: 7.0,
      amDepth: 0.14,
      amInvert: true,
      earlyRefSend: 0.2,
      shimmerSend: 0.2,
      priority: 2,
      effects,
    }),
  );
  push(
    engine.playFmVoice({
      bus: "ui",
      timbre: "prism",
      carrierWave: "sine",
      freqStart: 659.26, // E5 (mod 2x = 1318.52 E6)
      modRatio: 2.0,
      modIndex: 0.55,
      modDecaySec: 0.1,
      unisonDetuneCents: 6,
      stereoWidth: 0.16,
      pan: -0.2,
      filterType: "lowpass",
      filterFreqStart: 3800,
      gainPeak: 0.072,
      attackSec: 0.07,
      decaySec: 0.34,
      startAt: t0,
      amRateHz: 7.0,
      amDepth: 0.14,
      amInvert: false,
      earlyRefSend: 0.2,
      shimmerSend: 0.24,
      priority: 2,
      effects,
    }),
  );
  push(
    engine.playFmVoice({
      bus: "ui",
      timbre: "prism",
      carrierWave: "sine",
      freqStart: 1174.66, // D6 (mod 2x & overtone 2x = 2349.32 D7)
      modRatio: 2.0,
      modIndex: 0.65,
      modDecaySec: 0.09,
      unisonDetuneCents: 6,
      stereoWidth: 0.18,
      pan: 0.22,
      filterType: "lowpass",
      filterFreqStart: 4400,
      gainPeak: 0.066,
      attackSec: 0.072,
      decaySec: 0.34,
      startAt: t0,
      amRateHz: 7.0,
      amDepth: 0.14,
      amInvert: true,
      overtones: [{ ratio: 2.0, gain: 0.14, wave: "sine", decayRatio: 0.55 }],
      earlyRefSend: 0.22,
      shimmerSend: 0.28,
      priority: 2,
      effects,
    }),
  );
  push(
    engine.playNoise({
      bus: "ui",
      color: "white",
      bpFreqStart: 3600,
      bpFreqEnd: 4100,
      bpQ: 6.0,
      bp2FreqStart: 1850,
      bp2FreqEnd: 2400,
      bp2Q: 2.4,
      bp2Gain: 0.45,
      lpFreq: 4800,
      gainPeak: 0.088, // calm -28 dBFS crystal filament + harmonic mist
      attackSec: 0.065,
      decaySec: 0.28,
      startAt: t0,
      stereoSpread: 0.36,
      earlyRefSend: 0.14,
      shimmerSend: 0.22,
      priority: 1,
      effects,
    }),
  );
}

/**
 * M10: Dual-tier esports slow-roll (800ms 3-stage savor / 480ms 2-stage fast-protected NEW SSR/UR).
 * Composite voice-packed so L1 + L2 + L3 stay strictly <= MAX_VOICES (16) with ZERO synchronous
 * voice stealing, while delivering 5+ lush orchestral/foley tracks + dramatic reverse-intake suckback!
 * In reducedMotion, collapses cleanly to 0ms full signature chord to match 240ms opacity crossfade.
 */
export function playSlowRoll(
  engine: SafeAudioEngine,
  rarity: "SSR" | "UR",
  isNew: boolean,
  mode: "savor_3stage" | "fast_2stage",
  effects?: EffectController,
): void {
  const t0 = engine.scheduleAt(0, 3);
  if (engine.isReducedMotion) {
    engine.playSignatureChord(rarity, isNew, t0, effects, mode === "fast_2stage");
    return;
  }

  const isUr = rarity === "UR";

  if (mode === "fast_2stage") {
    // Voice 1 (7-osc composite): S1 (0..240ms) D5add9 (D2 sub + stereo D3, A3, E4, A4) + 200..240ms -10 dB micro-breath
    engine.playUnisonTone({
      bus: "riser",
      wave: "triangle",
      timbre: isUr ? "brass" : "choir",
      freqStart: 146.83, // D3
      unisonDetuneCents: 7,
      stereoWidth: 0.24,
      subGain: 0.48, // Centered D2 (73.42 Hz) foundation
      overtones: [
        { ratio: 1.4983, gain: 0.56, timbre: isUr ? "brass" : "choir", pan: -0.14, detuneCents: -4 }, // A3 (220.00)
        { ratio: 1.4983, gain: 0.56, timbre: isUr ? "brass" : "choir", pan: 0.14, detuneCents: 4 },
        { ratio: 2.2449, gain: 0.54, timbre: "choir", pan: -0.26, detuneCents: -5 }, // E4 (329.63)
        { ratio: 2.9966, gain: 0.52, timbre: "glass", pan: 0.26, detuneCents: 5 }, // A4 (440.00)
      ],
      filterType: "lowpass",
      filterFreqStart: 1150,
      filterFreqPeak: isUr ? 2500 : 2150,
      filterPeakAtSec: 0.16,
      filterFreqEnd: 1450,
      filterQ: 1.7,
      gainPeak: 0.165,
      attackSec: 0.014,
      decaySec: 0.238,
      dipAtSec: 0.236,
      dipGainRatio: 0.316, // -10 dB micro-breath at 200..240ms
      dipRampSec: 0.038,
      startAt: t0,
      earlyRefSend: 0.2,
      shimmerSend: isUr ? 0.18 : 0.12,
      priority: 3,
      effects,
    });

    // Voice 2: Dramatic reverse-intake breath suckback (152..238ms)
    engine.playAirSwell({
      bus: "riser",
      color: "white",
      startAt: t0 + 0.152,
      attackSec: 0.072,
      decaySec: 0.014,
      gainPeak: isUr ? 0.115 : 0.092,
      bpFreqStart: 1100,
      bpFreqEnd: 3900,
      bpQ: 2.2,
      highBandStart: 2400,
      highBandEnd: 5200,
      highBandQ: 2.6,
      highBandGain: 0.48,
      stereoSpread: 0.38,
      concaveRise: true,
      cutFloor: 0.0003,
      earlyRefSend: 0.18,
      shimmerSend: 0.16,
      priority: 3,
      effects,
    });

    // Voices 3..13 (UR=11 / SSR=8) + Voice 14 (FM prism/glass crest) -> total <= 14 voices (ZERO eviction!)
    const tClimax = t0 + 0.24;
    engine.playSignatureChord(rarity, isNew, tClimax, effects, true);
    engine.playFmVoice({
      bus: "impactClimax",
      timbre: isUr ? "prism" : "glass",
      carrierWave: "sine",
      freqStart: isUr ? 1174.66 : 880.0, // D6 (UR) / A5 (SSR)
      modRatio: isUr ? 3.5 : 2.0,
      modIndex: isUr ? 0.9 : 0.85,
      modDecaySec: 0.075,
      unisonDetuneCents: 6,
      stereoWidth: isUr ? 0.44 : 0.34,
      gainPeak: 0.072,
      attackSec: 0.012,
      decaySec: isUr ? 0.72 : 0.48,
      startAt: tClimax + (isUr ? 0.18 : 0.11),
      filterFreqStart: isUr ? 5200 : 4400,
      overtones: isUr
        ? [{ ratio: 1.5, gain: 0.16, wave: "sine", decayRatio: 0.55 }] // A6 crystal halo
        : undefined,
      earlyRefSend: 0.26,
      shimmerSend: isUr ? 0.4 : 0.32,
      priority: 4,
      effects,
    });
    return;
  }

  // Savor 800ms 3-stage: 4 composite pre-climax voices + playSignatureChord (UR=11/SSR=8) + 1 FM crest = <=16 voices!
  // Voice 1 (7-osc composite): L1 (0..280ms) Dsus4 (centered D2 pedal + stereo D3, A3, G4 choir/glass swell)
  engine.playUnisonTone({
    bus: "riser",
    wave: "triangle",
    timbre: "choir",
    freqStart: 146.83, // D3
    unisonDetuneCents: 7,
    stereoWidth: 0.24,
    subGain: 0.52, // Centered D2 (73.42 Hz) warm pedal
    overtones: [
      { ratio: 1.4983, gain: 0.56, timbre: "choir", pan: -0.14, detuneCents: -4 }, // A3 (220.00)
      { ratio: 1.4983, gain: 0.56, timbre: "choir", pan: 0.14, detuneCents: 4 },
      { ratio: 2.6697, gain: 0.54, timbre: "choir", pan: -0.26, detuneCents: -5 }, // G4 (392.00 sus4)
      { ratio: 2.6697, gain: 0.42, timbre: "glass", pan: 0.26, detuneCents: 5 },
    ],
    filterType: "lowpass",
    filterFreqStart: 820,
    filterFreqPeak: 1380,
    filterPeakAtSec: 0.19,
    filterFreqEnd: 1080,
    filterQ: 1.4,
    gainPeak: 0.26,
    attackSec: 0.022,
    decaySec: 0.275,
    startAt: t0,
    earlyRefSend: 0.18,
    shimmerSend: 0.12,
    priority: 3,
    effects,
  });

  // Voice 2 (composite foley+foil blade): L1 (0..265ms) foil-edge breeze + L2 (280..548ms) rising prism blade sweep
  engine.playFoleyStack({
    bus: "riser",
    startAt: t0,
    earlyRefSend: 0.18,
    shimmerSend: 0.22,
    priority: 3,
    effects,
    noiseLayers: [
      {
        color: "pink",
        bpFreqStart: 750,
        bpFreqEnd: 1900,
        bpQ: 1.6,
        gainPeak: 0.068,
        attackSec: 0.16,
        decaySec: 0.095,
        stereoSpread: 0.28,
      },
      {
        color: "white",
        offsetDelaySec: 0.02,
        bpFreqStart: 2200,
        bpFreqEnd: 3500,
        bpQ: 2.4,
        gainPeak: 0.036,
        attackSec: 0.14,
        decaySec: 0.09,
        stereoSpread: 0.34,
      },
    ],
    bodyLayers: [
      {
        offsetDelaySec: 0.28,
        timbre: "prism",
        wave: "sine",
        freqStart: 587.33, // D5
        freqEnd: isUr ? 1174.66 : 880.0, // -> D6 (UR) / A5 (SSR)
        freqDurSec: 0.23,
        lpFreq: isUr ? 4400 : 3600,
        gainPeak: 0.056,
        attackSec: 0.035,
        decaySec: 0.225,
        pan: -0.34,
      },
      {
        offsetDelaySec: 0.284,
        timbre: "glass",
        wave: "sine",
        freqStart: 589.5, // gentle stereo beat companion
        freqEnd: isUr ? 1179.0 : 883.0,
        freqDurSec: 0.23,
        lpFreq: isUr ? 4600 : 3800,
        gainPeak: 0.052,
        attackSec: 0.035,
        decaySec: 0.22,
        pan: 0.34,
      },
    ],
  });

  // Voice 3 (9-osc UR / 7-osc SSR composite): L2 (280..560ms) swelling horn/string choir A/D (+ UR E5)
  // with rhythmic shimmer pulse + dramatic 520..560ms -12 dB intake breath suckback!
  const l2Start = t0 + 0.28;
  const l2Overtones: OvertoneSpec[] = [
    { ratio: 1.4983, gain: 0.56, timbre: "brass", pan: -0.16, detuneCents: -5 }, // E4 (329.63)
    { ratio: 1.4983, gain: 0.56, timbre: "choir", pan: 0.16, detuneCents: 5 },
    { ratio: 2.0, gain: 0.58, timbre: "choir", pan: -0.28, detuneCents: -4 }, // A4 (440.00)
    { ratio: 2.5198, gain: 0.56, timbre: "glass", pan: 0.28, detuneCents: 4 }, // C#5 (554.37)
  ];
  if (isUr) {
    l2Overtones.push(
      { ratio: 2.9966, gain: 0.48, timbre: "prism", pan: -0.36, detuneCents: -5 }, // UR E5 (659.26)
      { ratio: 2.9966, gain: 0.44, timbre: "glass", pan: 0.36, detuneCents: 5 },
    );
  }
  engine.playUnisonTone({
    bus: "riser",
    wave: "sawtooth",
    timbre: "brass",
    freqStart: 220.0, // A3 dominant anchor
    unisonDetuneCents: 9,
    stereoWidth: 0.26,
    subGain: 0.34, // Centered A2 (110 Hz) orchestral chest
    overtones: l2Overtones,
    fmRatio: 1.0,
    fmIndex: 0.52,
    fmDecaySec: 0.055,
    filterType: "lowpass",
    filterFreqStart: 1050,
    filterFreqPeak: isUr ? 3200 : 2700,
    filterPeakAtSec: 0.21,
    filterFreqEnd: 1700,
    filterQ: 1.8,
    amRateHz: isUr ? 9.5 : 8.0,
    amDepth: 0.12,
    gainPeak: 0.17,
    attackSec: 0.016,
    decaySec: 0.282,
    dipAtSec: 0.278,
    dipGainRatio: 0.25, // -12 dB intake breath suckback across 520..560ms!
    dipRampSec: 0.038,
    startAt: l2Start,
    earlyRefSend: 0.25,
    shimmerSend: isUr ? 0.28 : 0.2,
    priority: 3,
    effects,
  });

  // Voice 4: Dramatic 476..558ms concave reverse-intake breath suckback right before L3 blooms!
  engine.playAirSwell({
    bus: "riser",
    color: "white",
    startAt: t0 + 0.476,
    attackSec: 0.072,
    decaySec: 0.012,
    gainPeak: isUr ? 0.14 : 0.11,
    bpFreqStart: 950,
    bpFreqEnd: 4400,
    bpQ: 2.4,
    highBandStart: 2400,
    highBandEnd: 5600,
    highBandQ: 2.8,
    highBandGain: 0.55,
    stereoSpread: 0.46,
    concaveRise: true,
    cutFloor: 0.0003,
    earlyRefSend: 0.22,
    shimmerSend: 0.22,
    priority: 3,
    effects,
  });

  // Voices 5..15 (UR=11 / SSR=8) + Voice 16 (L3 FM prism sparkle crest) = <=16 voices (ZERO eviction!)
  const tL3 = t0 + 0.56;
  engine.playSignatureChord(rarity, isNew, tL3, effects, false);
  engine.playFmVoice({
    bus: "impactClimax",
    timbre: "prism",
    carrierWave: "sine",
    freqStart: isUr ? 1174.66 : 880.0, // D6 (UR) / A5 (SSR)
    modRatio: isUr ? 3.5 : 2.0,
    modIndex: isUr ? 0.95 : 0.9,
    modDecaySec: 0.09,
    unisonDetuneCents: 7,
    stereoWidth: isUr ? 0.48 : 0.36,
    gainPeak: 0.074,
    attackSec: 0.015,
    decaySec: isUr ? 0.92 : 0.6,
    startAt: tL3 + (isUr ? 0.22 : 0.14),
    filterFreqStart: isUr ? 5400 : 4600,
    overtones: isUr
      ? [{ ratio: 1.5, gain: 0.16, wave: "sine", decayRatio: 0.55 }] // A6 cathedral sparkle
      : undefined,
    earlyRefSend: 0.28,
    shimmerSend: isUr ? 0.42 : 0.36,
    priority: 4,
    effects,
  });
}

/**
 * M11: Honest 18% Overload Reversal (purple SR truncation -> destabilizing stereo tremor & whine ->
 * 350ms 4-mode crystal reality-shatter -> 50ms crisp vacuum -> 440ms triumphant SSR/UR rebirth).
 * Composite voice-packed into <= 16 total VoiceHandles so Stage 1, 2, 3, vacuum, and Stage 4 ALL
 * play with ZERO synchronous voice eviction!
 * Caller MUST guarantee hard-pity P=1 cards never invoke this function (F6 / A-F3).
 */
export function playOverloadReversal(
  engine: SafeAudioEngine,
  trueRarity: "SSR" | "UR",
  isNew: boolean,
  effects?: EffectController,
): void {
  const t0 = engine.scheduleAt(0, 3);
  if (engine.isReducedMotion) {
    // Reduced motion shifts smooth harmonic modulation to 140ms (A-F9; zero sudden fracture crack)
    engine.playUnisonTone({
      bus: "riser",
      wave: "triangle",
      timbre: "choir",
      freqStart: 293.66, // D4
      overtones: [
        { ratio: 1.2599, gain: 0.88, timbre: "choir" }, // F#4
        { ratio: 1.4983, gain: 0.82, timbre: "choir" }, // A4
      ],
      filterType: "lowpass",
      filterFreqStart: 1850,
      gainPeak: 0.145,
      attackSec: 0.012,
      decaySec: 0.13,
      startAt: t0,
      earlyRefSend: 0.14,
      priority: 3,
      effects,
    });
    engine.playSignatureChord(trueRarity, isNew, t0 + 0.14, effects, true);
    return;
  }

  const isUr = trueRarity === "UR";

  // Voice 1 (7-osc composite): Stage 1 (0..220ms) moody truncated purple Dmaj7 (D4, F#4, A4 — withholding C#5)
  engine.playUnisonTone({
    bus: "riser",
    wave: "triangle",
    timbre: "choir",
    freqStart: 293.66, // D4
    unisonDetuneCents: 6,
    stereoWidth: 0.22,
    subGain: 0.48, // Centered D3 (146.83 Hz) dark warm pad anchor
    overtones: [
      { ratio: 1.2599, gain: 0.56, timbre: "choir", pan: -0.14, detuneCents: -4 }, // F#4 (369.99)
      { ratio: 1.2599, gain: 0.56, timbre: "choir", pan: 0.14, detuneCents: 4 },
      { ratio: 1.4983, gain: 0.56, timbre: "choir", pan: -0.26, detuneCents: -5 }, // A4 (440.00)
      { ratio: 1.4983, gain: 0.44, timbre: "glass", pan: 0.26, detuneCents: 5 },
    ],
    filterType: "lowpass",
    filterFreqStart: 2050,
    filterFreqEnd: 1500,
    gainPeak: 0.29,
    attackSec: 0.012,
    decaySec: 0.22,
    startAt: t0,
    earlyRefSend: 0.18,
    shimmerSend: 0.12,
    priority: 3,
    effects,
  });

  // Voice 2 (6-osc + 16Hz vibrato composite): Stage 2 (220..350ms) destabilizing brass bend A#4->B4->C#5
  // + rising sub-pressure (D2/D3 -> F2/F3) + rising narrowband crystalline whine, razor-cut at 346ms!
  const tStrain = t0 + 0.22;
  engine.playUnisonTone({
    bus: "riser",
    wave: "sawtooth",
    timbre: "brass",
    freqStart: 466.16, // A#4
    freqEnd: 554.37, // -> B4 -> C#5
    freqDurSec: 0.12,
    unisonDetuneCents: 11,
    stereoWidth: 0.34,
    vibratoRateHz: 16,
    vibratoDepthCents: 20,
    overtones: [
      { ratio: 0.1575, gain: 0.72, wave: "sine", pan: 0 }, // Sub-pressure rise (~73 -> 87 Hz)
      { ratio: 0.315, gain: 0.36, wave: "triangle", pan: 0 }, // 2nd harm chest rise
      { ratio: 4.72, gain: 0.26, timbre: "glass", pan: 0.28 }, // Narrow crystalline whine (2.2 -> 2.6 kHz)
      { ratio: 7.5, gain: 0.16, wave: "sine", pan: -0.28 }, // Upper reality-tear harmonic (3.5 -> 4.16 kHz)
    ],
    filterType: "lowpass",
    filterFreqStart: 1600,
    filterFreqEnd: 4600,
    filterQ: 2.3,
    gainPeak: 0.21,
    attackSec: 0.008,
    decaySec: 0.122,
    dipAtSec: 0.124,
    dipGainRatio: 0.015, // Razor snap-cut right before 350ms fracture!
    dipRampSec: 0.01,
    startAt: tStrain,
    earlyRefSend: 0.2,
    priority: 3,
    effects,
  });

  // Voice 3: Stage 2 (220..348ms) stereo tension noise sweep & concave implosion cutting at 348ms
  engine.playAirSwell({
    bus: "riser",
    color: "white",
    startAt: tStrain,
    attackSec: 0.116,
    decaySec: 0.012,
    gainPeak: 0.165,
    bpFreqStart: 2000,
    bpFreqEnd: 5400,
    bpQ: 2.8,
    highBandStart: 3200,
    highBandEnd: 6800,
    highBandQ: 3.2,
    highBandGain: 0.55,
    stereoSpread: 0.44,
    concaveRise: true,
    cutFloor: 0.0003,
    priority: 3,
    effects,
  });

  // Voice 4 (8-source composite): Stage 3 (350ms) 4-mode stereo crystal/glass shatter
  // + 38ms HP 3200Hz crystal crack + heavy 125->46Hz sub-drop (all ending cleanly by 398ms for vacuum!)
  const tCrack = t0 + 0.35;
  engine.playModalCluster({
    bus: "impactClimax",
    startAt: tCrack,
    attackSec: 0.003,
    hpFreq: 1200,
    partials: [
      { freq: 1480, gain: 0.17, decaySec: 0.04, timbre: "glass", pan: -0.45 },
      { freq: 2340, gain: 0.16, decaySec: 0.036, timbre: "glass", pan: 0.42 },
      { freq: 3580, gain: 0.13, decaySec: 0.032, wave: "sine", pan: -0.32 },
      { freq: 5120, gain: 0.095, decaySec: 0.026, wave: "sine", pan: 0.48 },
    ],
    impactNoise: {
      color: "white",
      hpFreq: 3200,
      peakFreq: 4800,
      peakGainDb: 5,
      gainPeak: 0.44,
      attackSec: 0.003,
      decaySec: 0.034,
      stereoSpread: 0.42,
    },
    bodyThud: {
      freqStart: 125,
      freqEnd: 46,
      freqDurSec: 0.044,
      gainPeak: 0.32,
      attackSec: 0.003,
      decaySec: 0.045,
      secondHarmonicGain: 0.44,
      pan: 0,
    },
    earlyRefSend: 0.3,
    priority: 4,
    effects,
  });

  // Voice 5 (composite): Stage 1 tense air bed (0..215ms) + Stage 3 scattered stereo crystal micro-shards (362/372ms)
  engine.playFoleyStack({
    bus: "impactClimax",
    startAt: t0,
    earlyRefSend: 0.22,
    priority: 3,
    effects,
    noiseLayers: [
      {
        color: "pink",
        bpFreqStart: 1100,
        bpFreqEnd: 1850,
        bpQ: 2.2,
        gainPeak: 0.042,
        attackSec: 0.02,
        decaySec: 0.19,
        stereoSpread: 0.22,
      },
      {
        color: "white",
        offsetDelaySec: 0.362,
        hpFreq: 4200,
        gainPeak: 0.18,
        attackSec: 0.003,
        decaySec: 0.022,
        pan: -0.46,
      },
      {
        color: "white",
        offsetDelaySec: 0.372,
        hpFreq: 4800,
        gainPeak: 0.15,
        attackSec: 0.003,
        decaySec: 0.018,
        pan: 0.48,
      },
    ],
    bodyLayers: [
      {
        offsetDelaySec: 0.362,
        timbre: "prism",
        wave: "sine",
        freqStart: 2793.83,
        freqEnd: 2489.02,
        freqDurSec: 0.022,
        gainPeak: 0.105,
        attackSec: 0.003,
        decaySec: 0.024,
        pan: -0.46,
      },
      {
        offsetDelaySec: 0.372,
        timbre: "glass",
        wave: "sine",
        freqStart: 3729.31,
        freqEnd: 3322.44,
        freqDurSec: 0.018,
        gainPeak: 0.09,
        attackSec: 0.003,
        decaySec: 0.02,
        pan: 0.48,
      },
    ],
  });

  // Crisp 50ms micro-vacuum duck (390..436ms) across all 3 wet aux returns before 440ms explosive rebirth!
  engine.duckReverbReturn(0.025, t0 + 0.39, 0.01, t0 + 0.436, 0.006);

  // Stage 4 (440ms): Voices 6..16 (UR=11 -> 16/16 exact, ZERO eviction; SSR=8 + 1 FM crest -> 14/16!)
  const tRebirth = t0 + 0.44;
  engine.playSignatureChord(trueRarity, isNew, tRebirth, effects, false);
  if (!isUr) {
    engine.playFmVoice({
      bus: "impactClimax",
      timbre: "glass",
      carrierWave: "sine",
      freqStart: 880.0, // A5 golden rebirth sparkle crest
      modRatio: 2.0,
      modIndex: 0.95,
      modDecaySec: 0.08,
      unisonDetuneCents: 6,
      stereoWidth: 0.38,
      gainPeak: 0.078,
      attackSec: 0.012,
      decaySec: 0.58,
      startAt: tRebirth + 0.11,
      filterFreqStart: 4600,
      earlyRefSend: 0.28,
      shimmerSend: 0.36,
      priority: 4,
      effects,
    });
  }
}

/**
 * M13: Heavy 5-track mechanical ex-libris steel imprint stamp (125ms standard / 30ms -3 dB reducedMotion).
 * Includes iOS near-field transient compensation, 4-mode forged steel resonance, weighted desk thud,
 * embossed cotton-card fiber crunch, and +65ms mechanical spring recoil click.
 */
export function playImprintStamp(engine: SafeAudioEngine): void {
  const offset = engine.isReducedMotion ? 0.03 : 0.125;
  const gainScale = engine.isReducedMotion ? 0.71 : 1.0; // -3 dB in RM
  const iosScale = engine.iosNearFieldScale(1.5);
  const t0 = engine.scheduleAt(offset, 3);

  // Tracks 1–3 (1 composite voice): steel-die crack + 4-mode forged steel resonance + heavy desk press thud
  engine.playModalCluster({
    bus: "impactClimax",
    startAt: t0,
    attackSec: 0.003,
    hpFreq: 1200,
    partials: [
      { freq: 1860, gain: 0.18 * gainScale, decaySec: 0.078, wave: "sine", pan: -0.14 },
      { freq: 2940, gain: 0.145 * gainScale, decaySec: 0.055, wave: "sine", pan: 0.16 },
      { freq: 4420, gain: 0.105 * gainScale, decaySec: 0.036, wave: "sine", pan: -0.2 },
      { freq: 6180, gain: 0.065 * gainScale, decaySec: 0.024, wave: "sine", pan: 0.22 },
    ],
    impactNoise: {
      color: "white",
      bpFreqStart: 3400,
      bpQ: 2.4,
      peakFreq: 4800,
      peakGainDb: 4,
      gainPeak: Math.min(0.48, 0.36 * gainScale * iosScale),
      attackSec: 0.003,
      decaySec: 0.012,
      stereoSpread: 0.18,
    },
    bodyThud: {
      freqStart: 215,
      freqEnd: 74,
      freqDurSec: 0.048,
      gainPeak: 0.29 * gainScale,
      attackSec: 0.003,
      decaySec: 0.052,
      secondHarmonicGain: 0.45 * iosScale,
      pan: 0,
    },
    earlyRefSend: engine.isIosLike ? 0.08 : 0.18,
    priority: 3,
  });

  // Track 4: Forged steel anvil metallic bite (2-op inharmonic FM transient)
  engine.playFmVoice({
    bus: "impactClimax",
    carrierWave: "sine",
    freqStart: 1860,
    modRatio: 1.414,
    modIndex: 2.1,
    modDecaySec: 0.022,
    filterType: "highpass",
    filterFreqStart: 1400,
    gainPeak: 0.13 * gainScale * iosScale,
    attackSec: 0.003,
    decaySec: 0.04,
    startAt: t0,
    earlyRefSend: engine.isIosLike ? 0.06 : 0.14,
    priority: 3,
  });

  // Track 5: Embossed cotton-card fiber crunch (+4ms) + mechanical spring recoil click & latch (+65ms)
  engine.playFoleyStack({
    bus: "foil",
    startAt: t0,
    dryDirect: engine.isIosLike,
    earlyRefSend: 0.1,
    priority: 2,
    noiseLayers: [
      {
        color: "pink",
        offsetDelaySec: 0.004,
        bpFreqStart: 1350,
        bpFreqEnd: 780,
        bpQ: 1.8,
        lpFreq: 2400,
        gainPeak: 0.19 * gainScale,
        attackSec: 0.004,
        decaySec: 0.032,
        stereoSpread: 0.16,
      },
      {
        color: "white",
        offsetDelaySec: 0.065,
        bpFreqStart: 2850,
        bpFreqEnd: 3400,
        bpQ: 5.0,
        gainPeak: 0.1 * gainScale * iosScale,
        attackSec: 0.003,
        decaySec: 0.012,
        pan: 0.12,
      },
    ],
    bodyLayers: [
      {
        offsetDelaySec: 0.065,
        wave: "sine",
        freqStart: 2680,
        freqEnd: 2940,
        freqDurSec: 0.014,
        gainPeak: 0.052 * gainScale * iosScale,
        attackSec: 0.003,
        decaySec: 0.016,
        pan: 0.12,
      },
    ],
  });
}

// ============================================================================
// S5 Scouting Blitz, S7 Original Ult 100%/Q & S8 Equal-Weight Chapter Sounds
// (Explicitly decoupled from packEffects so secondary loops never go mute, A-F4!)
// ============================================================================

/** S5: 3-tier escalating dossier clue cues (strictly zero rarity encoding, F7; 800ms unlock stays silent). */
export function playBlitzClueReveal(engine: SafeAudioEngine, tier: 1 | 2 | 3): void {
  const t0 = engine.scheduleAt(0, 1);
  if (tier === 1) {
    // L1 (0s): Heavy archival paper turn + page-edge air + soft dossier settle
    engine.playFoleyStack({
      bus: "ui",
      startAt: t0,
      earlyRefSend: 0.08,
      priority: 1,
      noiseLayers: [
        {
          color: "pink",
          bpFreqStart: 920,
          bpFreqEnd: 1420,
          bpQ: 1.4,
          gainPeak: 0.22,
          attackSec: 0.006,
          decaySec: 0.052,
          pan: -0.14,
          panEnd: 0.14,
        },
        {
          color: "white",
          offsetDelaySec: 0.008,
          bpFreqStart: 2200,
          bpFreqEnd: 2700,
          bpQ: 2.6,
          lpFreq: 3400,
          gainPeak: 0.065,
          attackSec: 0.005,
          decaySec: 0.038,
          stereoSpread: 0.14,
        },
      ],
      bodyLayers: [
        {
          wave: "sine",
          offsetDelaySec: 0.012,
          freqStart: 150,
          freqEnd: 96,
          freqDurSec: 0.028,
          lpFreq: 300,
          gainPeak: 0.075,
          attackSec: 0.005,
          decaySec: 0.036,
        },
      ],
    });
  } else if (tier === 2) {
    // L2 (+2.5s): Folio slide + crisp pin/tack click + wood-bodied tactile tick
    engine.playFoleyStack({
      bus: "ui",
      startAt: t0,
      earlyRefSend: 0.1,
      priority: 1,
      noiseLayers: [
        {
          color: "pink",
          bpFreqStart: 1150,
          bpFreqEnd: 1720,
          bpQ: 1.5,
          gainPeak: 0.22,
          attackSec: 0.006,
          decaySec: 0.056,
          pan: -0.18,
          panEnd: 0.18,
        },
        {
          color: "white",
          offsetDelaySec: 0.012,
          bpFreqStart: 2400,
          bpQ: 3.8,
          gainPeak: 0.095,
          attackSec: 0.003,
          decaySec: 0.018,
          pan: 0.12,
        },
      ],
      bodyLayers: [
        {
          offsetDelaySec: 0.012,
          timbre: "wood",
          wave: "sine",
          freqStart: 1100,
          gainPeak: 0.072,
          attackSec: 0.004,
          decaySec: 0.026,
          pan: 0.1,
        },
      ],
    });
  } else {
    // L3 (+5.0s): Soft tactical radar sweep + airy D5 glass harmonic ping
    engine.playFoleyStack({
      bus: "ui",
      startAt: t0,
      earlyRefSend: 0.12,
      priority: 1,
      noiseLayers: [
        {
          color: "pink",
          bpFreqStart: 1350,
          bpFreqEnd: 2050,
          bpQ: 1.8,
          gainPeak: 0.22,
          attackSec: 0.006,
          decaySec: 0.058,
          pan: -0.22,
          panEnd: 0.22,
        },
        {
          color: "white",
          offsetDelaySec: 0.006,
          bpFreqStart: 2800,
          bpFreqEnd: 3400,
          bpQ: 3.2,
          lpFreq: 4200,
          gainPeak: 0.07,
          attackSec: 0.006,
          decaySec: 0.046,
          stereoSpread: 0.2,
        },
      ],
    });
    engine.playFmVoice({
      bus: "ui",
      timbre: "glass",
      carrierWave: "sine",
      freqStart: 587.33, // D5 soft radar harmonic ping
      modRatio: 2.0,
      modIndex: 0.45,
      modDecaySec: 0.035,
      filterFreqStart: 2800,
      gainPeak: 0.076,
      attackSec: 0.006,
      decaySec: 0.072,
      startAt: t0 + 0.01,
      overtones: [{ ratio: 2.0, gain: 0.16, wave: "sine", decayRatio: 0.55 }],
      earlyRefSend: 0.14,
      shimmerSend: 0.1,
      priority: 1,
    });
  }
}

/**
 * S5: Answer feedback:
 * - Right: Celebratory multi-track woodWave/marimba body + FM bell sparkle D5 -> F#5 (+ A5 snipe) + airy halo.
 * - Wrong: STRICTLY non-shaming Audio Tier 1 (-22 ~ -18 dBFS) — warm cotton-paper flip + soft damped
 *   wooden E4 -> D4 downward major 2nd (LPF 950 Hz, uiBus, zero shaming buzzer).
 */
export function playBlitzAnswer(
  engine: SafeAudioEngine,
  correct: boolean,
  snipeBonus = false,
): void {
  const t0 = engine.scheduleAt(0, 1);
  if (correct) {
    const notes: ChordNoteSpec[] = [
      {
        freq: 587.33, // D5
        wave: "triangle",
        timbre: "wood",
        gain: 0.21,
        staggerSec: 0,
        attackSec: 0.006,
        decaySec: 0.15,
        lpStart: 2800,
        pan: -0.14,
        unisonDetuneCents: 5,
        stereoWidth: 0.12,
        fmRatio: 2.0,
        fmIndex: 0.85,
        fmDecaySec: 0.045,
        overtones: [{ ratio: 2.0, gain: 0.18, timbre: "glass", decayRatio: 0.5 }],
        earlyRefSend: 0.18,
        shimmerSend: snipeBonus ? 0.2 : 0.14,
      },
      {
        freq: 739.99, // F#5
        wave: "sine",
        timbre: "wood",
        gain: 0.21,
        staggerSec: 0.052,
        attackSec: 0.006,
        decaySec: 0.17,
        lpStart: 2900,
        pan: 0.14,
        unisonDetuneCents: 5,
        stereoWidth: 0.12,
        fmRatio: 2.0,
        fmIndex: 0.95,
        fmDecaySec: 0.05,
        overtones: [{ ratio: 2.0, gain: 0.18, timbre: "glass", decayRatio: 0.5 }],
        earlyRefSend: 0.2,
        shimmerSend: snipeBonus ? 0.22 : 0.16,
      },
    ];
    if (snipeBonus) {
      notes.push({
        freq: 880.0, // A5 fast/perfect crest
        wave: "sine",
        timbre: "glass",
        gain: 0.19,
        staggerSec: 0.104,
        attackSec: 0.006,
        decaySec: 0.2,
        lpStart: 3400,
        pan: 0.24,
        unisonDetuneCents: 6,
        stereoWidth: 0.16,
        fmRatio: 2.0,
        fmIndex: 1.05,
        fmDecaySec: 0.055,
        overtones: [{ ratio: 2.0, gain: 0.2, timbre: "prism", decayRatio: 0.5 }],
        earlyRefSend: 0.22,
        shimmerSend: 0.28,
      });
    }
    engine.playChord("ui", notes, t0, 2);
    engine.playNoise({
      bus: "ui",
      color: "white",
      bpFreqStart: 1900,
      bpFreqEnd: 3200,
      bpQ: 2.2,
      lpFreq: 4200,
      gainPeak: 0.055,
      attackSec: 0.014,
      decaySec: snipeBonus ? 0.19 : 0.14,
      startAt: t0 + 0.015,
      stereoSpread: 0.24,
      shimmerSend: 0.12,
      priority: 1,
    });
    return;
  }

  // Merged Direction 3 Wrong-Answer Spec: Audio Tier 1 (-22 ~ -18 dBFS), warm cotton paper + damped wood E4 -> D4
  engine.playFoleyStack({
    bus: "ui",
    startAt: t0,
    priority: 1,
    noiseLayers: [
      {
        color: "pink",
        lpFreq: 950,
        bpFreqStart: 920,
        bpFreqEnd: 520,
        bpQ: 1.2,
        gainPeak: 0.16,
        attackSec: 0.008,
        decaySec: 0.088,
        stereoSpread: 0.05,
      },
      {
        color: "pink",
        offsetDelaySec: 0.025,
        lpFreq: 850,
        bpFreqStart: 540,
        bpFreqEnd: 380,
        bpQ: 1.1,
        gainPeak: 0.065,
        attackSec: 0.008,
        decaySec: 0.06,
      },
    ],
  });
  engine.playChord(
    "ui",
    [
      {
        freq: 329.63, // E4
        wave: "triangle",
        timbre: "wood",
        gain: 0.11,
        staggerSec: 0,
        attackSec: 0.008,
        decaySec: 0.075,
        lpStart: 950,
        lpEnd: 780,
        pan: 0,
      },
      {
        freq: 293.66, // D4 downward major 2nd
        wave: "triangle",
        timbre: "wood",
        gain: 0.1,
        staggerSec: 0.06,
        attackSec: 0.008,
        decaySec: 0.088,
        lpStart: 950,
        lpEnd: 740,
        pan: 0,
      },
    ],
    t0,
    1,
  );
}

/** S5/Binder: Crisp pencil/nib tap + delicate crystalline A5 harmonic spark when adding to wishlist. */
export function playWishlistAdd(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 1);
  engine.playFoleyStack({
    bus: "ui",
    startAt: t0,
    earlyRefSend: 0.08,
    priority: 1,
    noiseLayers: [
      {
        color: "white",
        bpFreqStart: 2200,
        bpFreqEnd: 2600,
        bpQ: 2.8,
        gainPeak: 0.15,
        attackSec: 0.003,
        decaySec: 0.018,
      },
      {
        color: "pink",
        offsetDelaySec: 0.005,
        bpFreqStart: 1400,
        bpFreqEnd: 1900,
        bpQ: 1.8,
        gainPeak: 0.095,
        attackSec: 0.004,
        decaySec: 0.026,
        stereoSpread: 0.1,
      },
    ],
  });
  engine.playFmVoice({
    bus: "ui",
    timbre: "glass",
    carrierWave: "sine",
    freqStart: 880.0, // A5
    modRatio: 3.0,
    modIndex: 0.65,
    modDecaySec: 0.04,
    filterFreqStart: 3600,
    gainPeak: 0.11,
    attackSec: 0.005,
    decaySec: 0.105,
    startAt: t0 + 0.006,
    overtones: [{ ratio: 2.0, gain: 0.16, timbre: "prism", decayRatio: 0.5 }],
    earlyRefSend: 0.14,
    shimmerSend: 0.16,
    priority: 1,
  });
}

/**
 * S7: 100% Original copyright-safe Ult 100% ready surge (340ms, staggered +320ms during CLIMAX_HOLD).
 * Multi-track: filtered brassWave upward glide D4->D5 + centered sub-bloom + capacitor air swell
 * -> wide stereo unison power fifth/octave D5 + A5 + D6 with FM metallic crest & shimmer aux send.
 */
export function playUltReady(engine: SafeAudioEngine, delaySec = 0): void {
  const t0 = engine.scheduleAt(delaySec, 2);

  // Track 1: Filtered brassWave heroic upward octave glide (D4 -> D5)
  engine.playUnisonTone({
    bus: "impactTier12",
    wave: "triangle",
    timbre: "brass",
    freqStart: 293.66, // D4
    freqEnd: 587.33, // -> D5
    freqDurSec: 0.11,
    unisonDetuneCents: 8,
    stereoWidth: 0.24,
    filterType: "lowpass",
    filterFreqStart: 1100,
    filterFreqPeak: 3400,
    filterPeakAtSec: 0.095,
    filterFreqEnd: 2800,
    filterQ: 1.9,
    gainPeak: 0.196,
    attackSec: 0.008,
    decaySec: 0.115,
    startAt: t0,
    earlyRefSend: 0.22,
    shimmerSend: 0.2,
    priority: 3,
  });

  // Track 2: Centered D2 -> D3 heroic sub-bloom
  engine.playTone({
    bus: "impactTier12",
    wave: "sine",
    freqStart: 73.42, // D2
    freqEnd: 146.83, // -> D3
    freqDurSec: 0.11,
    filterType: "lowpass",
    filterFreqStart: 360,
    gainPeak: 0.225,
    attackSec: 0.012,
    decaySec: 0.21,
    startAt: t0,
    pan: 0,
    overtones: [{ ratio: 2.0, gain: 0.28, wave: "triangle", pan: 0 }],
    earlyRefSend: 0.14,
    priority: 3,
  });

  // Track 3: Rising air charge surge into 105ms crest
  engine.playAirSwell({
    bus: "impactTier12",
    color: "white",
    startAt: t0,
    attackSec: 0.095,
    decaySec: 0.028,
    gainPeak: 0.098,
    bpFreqStart: 1100,
    bpFreqEnd: 3800,
    bpQ: 2.2,
    stereoSpread: 0.36,
    concaveRise: true,
    earlyRefSend: 0.18,
    shimmerSend: 0.22,
    priority: 2,
  });

  // Track 4: Wide stereo detuned power fifth + octave (D5 + A5 + D6) + FM metallic glass crest + shimmer aux
  engine.playChord(
    "impactTier12",
    [
      {
        freq: 587.33, // D5
        wave: "triangle",
        timbre: "brass",
        gain: 0.175,
        staggerSec: 0,
        attackSec: 0.004,
        decaySec: 0.235,
        lpStart: 4200,
        lpEnd: 2400,
        pan: -0.36,
        unisonDetuneCents: 8,
        stereoWidth: 0.18,
        fmRatio: 2.0,
        fmIndex: 1.05,
        fmDecaySec: 0.06,
        earlyRefSend: 0.28,
        shimmerSend: 0.34,
      },
      {
        freq: 880.0, // A5
        wave: "triangle",
        timbre: "glass",
        gain: 0.175,
        staggerSec: 0.004,
        attackSec: 0.004,
        decaySec: 0.235,
        lpStart: 4400,
        lpEnd: 2600,
        pan: 0,
        unisonDetuneCents: 8,
        stereoWidth: 0.22,
        fmRatio: 2.0,
        fmIndex: 1.15,
        fmDecaySec: 0.065,
        overtones: [{ ratio: 1.0, gain: 0.24, timbre: "brass", detuneCents: -4 }],
        earlyRefSend: 0.28,
        shimmerSend: 0.36,
      },
      {
        freq: 1174.66, // D6
        wave: "triangle",
        timbre: "prism",
        gain: 0.16,
        staggerSec: 0.008,
        attackSec: 0.004,
        decaySec: 0.235,
        lpStart: 4800,
        lpEnd: 2800,
        pan: 0.38,
        unisonDetuneCents: 8,
        stereoWidth: 0.18,
        fmRatio: 2.756,
        fmIndex: 1.1,
        fmDecaySec: 0.065,
        earlyRefSend: 0.28,
        shimmerSend: 0.38,
      },
    ],
    t0 + 0.105,
    3,
  );
}

/**
 * S7: Press Q to open face-up 3-pick-1 Ult Draft (420ms).
 * Pressurized air sweep + kinetic sub-pulse + 3 stereo-fanned card-deal snaps + ascending A4->D5->F#5 bloom.
 */
export function playUltDraftOpen(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 2);

  // Track 1: Pressurized air sweep (0..90ms)
  engine.playAirSwell({
    bus: "foil",
    color: "white",
    startAt: t0,
    attackSec: 0.016,
    decaySec: 0.078,
    gainPeak: 0.25,
    bpFreqStart: 600,
    bpFreqEnd: 2800,
    bpQ: 1.6,
    highBandStart: 2200,
    highBandEnd: 4200,
    highBandQ: 2.2,
    highBandGain: 0.44,
    stereoSpread: 0.34,
    concaveRise: false,
    earlyRefSend: 0.18,
    priority: 2,
  });

  // Track 2: Centered kinetic sub-pulse (145 -> 68 Hz + mobile 2nd harmonic)
  engine.playTone({
    bus: "foil",
    wave: "sine",
    freqStart: 145,
    freqEnd: 68,
    freqDurSec: 0.075,
    gainPeak: 0.27,
    attackSec: 0.004,
    decaySec: 0.082,
    startAt: t0,
    pan: 0,
    overtones: [{ ratio: 2.0, gain: 0.38, wave: "triangle", pan: 0, decayRatio: 0.7 }],
    priority: 2,
  });

  // Track 3: 3 stereo-spread crisp card-deal snaps (90 / 155 / 220ms) bundled into 1 composite VoiceHandle
  engine.playFoleyStack({
    bus: "ui",
    startAt: t0,
    earlyRefSend: 0.2,
    priority: 2,
    noiseLayers: [
      {
        color: "pink",
        offsetDelaySec: 0.09,
        bpFreqStart: 1100,
        bpQ: 1.6,
        gainPeak: 0.24,
        attackSec: 0.004,
        decaySec: 0.036,
        pan: -0.32,
      },
      {
        color: "white",
        offsetDelaySec: 0.09,
        bpFreqStart: 2300,
        bpQ: 2.4,
        gainPeak: 0.11,
        attackSec: 0.003,
        decaySec: 0.018,
        pan: -0.32,
      },
      {
        color: "pink",
        offsetDelaySec: 0.155,
        bpFreqStart: 1320,
        bpQ: 1.6,
        gainPeak: 0.25,
        attackSec: 0.004,
        decaySec: 0.036,
        pan: 0,
      },
      {
        color: "white",
        offsetDelaySec: 0.155,
        bpFreqStart: 2650,
        bpQ: 2.4,
        gainPeak: 0.12,
        attackSec: 0.003,
        decaySec: 0.018,
        pan: 0,
      },
      {
        color: "pink",
        offsetDelaySec: 0.22,
        bpFreqStart: 1560,
        bpQ: 1.6,
        gainPeak: 0.26,
        attackSec: 0.004,
        decaySec: 0.036,
        pan: 0.32,
      },
      {
        color: "white",
        offsetDelaySec: 0.22,
        bpFreqStart: 3050,
        bpQ: 2.4,
        gainPeak: 0.125,
        attackSec: 0.003,
        decaySec: 0.018,
        pan: 0.32,
      },
    ],
  });

  // Track 4: Ascending stereo woodWave/glassWave major triad bloom (A4 -> D5 -> F#5) on impactTier12 (-14 dBFS spec punch)
  engine.playChord(
    "impactTier12",
    [
      {
        freq: 440.0, // A4
        wave: "triangle",
        timbre: "wood",
        gain: 0.16,
        staggerSec: 0,
        attackSec: 0.006,
        decaySec: 0.2,
        lpStart: 2600,
        lpEnd: 1900,
        pan: -0.32,
        unisonDetuneCents: 6,
        stereoWidth: 0.14,
        fmRatio: 2.0,
        fmIndex: 0.65,
        fmDecaySec: 0.045,
        earlyRefSend: 0.2,
        shimmerSend: 0.22,
      },
      {
        freq: 587.33, // D5
        wave: "triangle",
        timbre: "wood",
        gain: 0.165,
        staggerSec: 0.065,
        attackSec: 0.006,
        decaySec: 0.2,
        lpStart: 2800,
        lpEnd: 2000,
        pan: 0,
        unisonDetuneCents: 6,
        stereoWidth: 0.14,
        fmRatio: 2.0,
        fmIndex: 0.75,
        fmDecaySec: 0.05,
        overtones: [{ ratio: 2.0, gain: 0.16, timbre: "glass", decayRatio: 0.5 }],
        earlyRefSend: 0.22,
        shimmerSend: 0.26,
      },
      {
        freq: 739.99, // F#5
        wave: "triangle",
        timbre: "glass",
        gain: 0.165,
        staggerSec: 0.13,
        attackSec: 0.006,
        decaySec: 0.21,
        lpStart: 3100,
        lpEnd: 2200,
        pan: 0.32,
        unisonDetuneCents: 6,
        stereoWidth: 0.16,
        fmRatio: 2.0,
        fmIndex: 0.9,
        fmDecaySec: 0.055,
        overtones: [{ ratio: 2.0, gain: 0.18, timbre: "prism", decayRatio: 0.5 }],
        earlyRefSend: 0.24,
        shimmerSend: 0.3,
      },
    ],
    t0 + 0.09,
    2,
  );
}

/** S7: Deferring Ult Draft ("暂缓选择") soft layered paper fold (65ms, <= -24 dBFS Tier 0 calm, zero penalty). */
export function playUltDraftDefer(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 1);
  engine.playFoleyStack({
    bus: "ui",
    startAt: t0,
    priority: 1,
    noiseLayers: [
      {
        color: "pink",
        lpFreq: 1600,
        bpFreqStart: 1100,
        bpFreqEnd: 650,
        bpQ: 1.0,
        gainPeak: 0.68,
        attackSec: 0.008,
        decaySec: 0.056,
        stereoSpread: 0.1,
      },
      {
        color: "pink",
        offsetDelaySec: 0.014,
        lpFreq: 1100,
        bpFreqStart: 680,
        bpFreqEnd: 460,
        bpQ: 0.95,
        gainPeak: 0.32,
        attackSec: 0.006,
        decaySec: 0.042,
      },
    ],
    bodyLayers: [
      {
        offsetDelaySec: 0.016,
        wave: "sine",
        freqStart: 132,
        freqEnd: 82,
        freqDurSec: 0.036,
        lpFreq: 280,
        gainPeak: 0.095,
        attackSec: 0.008,
        decaySec: 0.044,
      },
    ],
  });
}

/**
 * S8: Tier 0 matte hardcover folio turn for Chapter / Debrief cards & 100% equal-weight Continue / Stop buttons.
 * Strictly <= -23 dBFS, dual-band soft paper air glide + gentle spine settle, zero asymmetric nudge.
 */
export function playChapterPageTurn(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 1);
  engine.playFoleyStack({
    bus: "ui",
    startAt: t0,
    earlyRefSend: 0.08,
    priority: 1,
    noiseLayers: [
      {
        color: "pink",
        lpFreq: 1450,
        bpFreqStart: 750,
        bpFreqEnd: 1100,
        bpQ: 1.0,
        gainPeak: 0.45,
        attackSec: 0.01,
        decaySec: 0.068,
        pan: -0.1,
        panEnd: 0.1,
      },
      {
        color: "white",
        offsetDelaySec: 0.014,
        lpFreq: 1900,
        bpFreqStart: 1350,
        bpFreqEnd: 920,
        bpQ: 1.5,
        gainPeak: 0.12,
        attackSec: 0.008,
        decaySec: 0.048,
        stereoSpread: 0.12,
      },
    ],
    bodyLayers: [
      {
        offsetDelaySec: 0.024,
        wave: "sine",
        freqStart: 120,
        freqEnd: 78,
        freqDurSec: 0.036,
        lpFreq: 260,
        gainPeak: 0.125,
        attackSec: 0.008,
        decaySec: 0.045,
      },
    ],
  });
}
