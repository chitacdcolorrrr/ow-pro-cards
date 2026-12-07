import type { Rarity } from "@ow-pro-cards/core";
import type { EffectController, SafeAudioEngine, VoiceHandle } from "./audio-core.js";

let activeShimmerVoices: VoiceHandle[] = [];
const shimmerCooldownByCard = new Map<string, number>();

/**
 * M08: 5-tier card-back hover/focus/long-press pure-timbre shimmer (A1-A).
 * Strictly omits F#4 (major 3rd) and C#5 (major 7th) so it NEVER spoils the full reveal chord!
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
    push(
      engine.playNoise({
        bus: "ui",
        color: "white",
        bpFreqStart: 800,
        bpQ: 1.5,
        gainPeak: 0.04, // -28 dBFS
        attackSec: 0.045,
        decaySec: 0.14,
        startAt: t0,
        priority: 1,
        effects,
      }),
    );
    return;
  }

  if (rarity === "R") {
    push(
      engine.playTone({
        bus: "ui",
        wave: "sine",
        freqStart: 293.66, // D4
        filterType: "lowpass",
        filterFreqStart: 1200,
        gainPeak: 0.05, // -26 dBFS
        attackSec: 0.045,
        decaySec: 0.18,
        startAt: t0,
        priority: 1,
        effects,
      }),
    );
    return;
  }

  if (rarity === "SR") {
    // Open fifth D4 + A4 (no F#4 / C#5)
    for (const freq of [293.66, 440.0]) {
      push(
        engine.playTone({
          bus: "ui",
          wave: "triangle",
          freqStart: freq,
          filterType: "lowpass",
          filterFreqStart: 1800,
          gainPeak: 0.045, // ~ -24 dBFS combined
          attackSec: 0.055,
          decaySec: 0.24,
          startAt: t0,
          priority: 1,
          effects,
        }),
      );
    }
    return;
  }

  if (rarity === "SSR") {
    // Stacked fifths D4 + A4 + E5
    for (const freq of [293.66, 440.0, 659.26]) {
      push(
        engine.playTone({
          bus: "ui",
          wave: "triangle",
          freqStart: freq,
          filterType: "lowpass",
          filterFreqStart: 2600,
          gainPeak: 0.046, // ~ -22 dBFS combined
          attackSec: 0.06,
          decaySec: 0.29,
          startAt: t0,
          priority: 2,
          effects,
        }),
      );
    }
    return;
  }

  // UR: Prismatic stacked fifths + octave D4 + A4 + E5 + D6 + subtle 3.6 kHz crystal thread
  for (const [freq, g] of [
    [293.66, 0.045],
    [440.0, 0.045],
    [659.26, 0.042],
    [1174.66, 0.036],
  ] as const) {
    push(
      engine.playTone({
        bus: "ui",
        wave: "sine",
        freqStart: freq,
        filterType: "lowpass",
        filterFreqStart: 3800,
        gainPeak: g,
        attackSec: 0.068,
        decaySec: 0.34,
        startAt: t0,
        priority: 2,
        effects,
      }),
    );
  }
  push(
    engine.playNoise({
      bus: "ui",
      color: "white",
      bpFreqStart: 3600,
      bpQ: 6.0,
      gainPeak: 0.031, // -30 dBFS crystal thread
      attackSec: 0.065,
      decaySec: 0.26,
      startAt: t0,
      priority: 1,
      effects,
    }),
  );
}

/**
 * M10: Dual-tier esports slow-roll (800ms 3-stage savor / 480ms 2-stage fast-protected NEW SSR/UR).
 * In reducedMotion, collapses cleanly to 0ms full signature chord to match opacity crossfade.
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

  if (mode === "fast_2stage") {
    // S1 (0ms): D5add9 (D3, A3, E4, A4) -> S2 (240ms): compact SSR/UR finale
    engine.playChord(
      "riser",
      [
        { freq: 146.83, wave: "triangle", gain: 0.13, staggerSec: 0, attackSec: 0.012, decaySec: 0.2, lpStart: 1800 },
        { freq: 220.0, wave: "triangle", gain: 0.12, staggerSec: 0.015, attackSec: 0.012, decaySec: 0.2, lpStart: 1800 },
        { freq: 329.63, wave: "triangle", gain: 0.11, staggerSec: 0.03, attackSec: 0.012, decaySec: 0.2, lpStart: 1800 },
        { freq: 440.0, wave: "triangle", gain: 0.11, staggerSec: 0.045, attackSec: 0.012, decaySec: 0.18, lpStart: 1800 },
      ],
      t0,
      3,
      effects,
    );
    engine.playSignatureChord(rarity, isNew, t0 + 0.24, effects, true);
    return;
  }

  // Savor 800ms 3-stage: L1 (0ms) Dsus4 -> L2 (280ms) A/D -> L3 (560ms) full SSR/UR finale
  engine.playChord(
    "riser",
    [
      { freq: 146.83, wave: "triangle", gain: 0.11, staggerSec: 0, attackSec: 0.018, decaySec: 0.25, lpStart: 1100 },
      { freq: 220.0, wave: "triangle", gain: 0.1, staggerSec: 0.018, attackSec: 0.018, decaySec: 0.25, lpStart: 1100 },
      { freq: 392.0, wave: "triangle", gain: 0.1, staggerSec: 0.036, attackSec: 0.018, decaySec: 0.24, lpStart: 1100 },
    ],
    t0,
    3,
    effects,
  );

  const l2Notes = [
    { freq: 220.0, wave: "triangle" as const, gain: 0.14, staggerSec: 0, attackSec: 0.014, decaySec: 0.24, lpStart: 1100, lpEnd: 2400 },
    { freq: 329.63, wave: "triangle" as const, gain: 0.13, staggerSec: 0.018, attackSec: 0.014, decaySec: 0.24, lpStart: 1200, lpEnd: 2400 },
    { freq: 440.0, wave: "triangle" as const, gain: 0.13, staggerSec: 0.036, attackSec: 0.014, decaySec: 0.23, lpStart: 1300, lpEnd: 2400 },
    { freq: 554.37, wave: "triangle" as const, gain: 0.13, staggerSec: 0.054, attackSec: 0.014, decaySec: 0.22, lpStart: 1400, lpEnd: 2400 },
  ];
  if (rarity === "UR") {
    l2Notes.push({
      freq: 659.26,
      wave: "triangle",
      gain: 0.12,
      staggerSec: 0.07,
      attackSec: 0.014,
      decaySec: 0.2,
      lpStart: 1600,
      lpEnd: 2600,
    });
  }
  engine.playChord("riser", l2Notes, t0 + 0.28, 3, effects);
  engine.playSignatureChord(rarity, isNew, t0 + 0.56, effects, false);
}

/**
 * M11: Honest 18% Overload Reversal (purple SR truncation -> tension tremor -> 350ms crack -> real SSR/UR).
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
    // Reduced motion shifts smooth harmonic modulation to 140ms (A-F9)
    engine.playChord(
      "riser",
      [
        { freq: 293.66, wave: "triangle", gain: 0.12, staggerSec: 0, attackSec: 0.012, decaySec: 0.13, lpStart: 1800 },
        { freq: 369.99, wave: "triangle", gain: 0.11, staggerSec: 0.02, attackSec: 0.012, decaySec: 0.12, lpStart: 1800 },
      ],
      t0,
      3,
      effects,
    );
    engine.playSignatureChord(trueRarity, isNew, t0 + 0.14, effects, true);
    return;
  }

  // 0..220ms: Truncated SR purple Dmaj7 (withholds C#5)
  engine.playChord(
    "riser",
    [
      { freq: 293.66, wave: "triangle", gain: 0.15, staggerSec: 0, attackSec: 0.01, decaySec: 0.21, lpStart: 2200 },
      { freq: 369.99, wave: "triangle", gain: 0.14, staggerSec: 0.025, attackSec: 0.01, decaySec: 0.19, lpStart: 2200 },
      { freq: 440.0, wave: "triangle", gain: 0.14, staggerSec: 0.05, attackSec: 0.01, decaySec: 0.17, lpStart: 2200 },
    ],
    t0,
    3,
    effects,
  );
  // 220..350ms: Micro-tremor escalation A#4 -> C#5 + bandpass crackle
  engine.playTone({
    bus: "riser",
    wave: "sawtooth",
    freqStart: 466.16,
    freqEnd: 554.37,
    freqDurSec: 0.125,
    filterType: "lowpass",
    filterFreqStart: 1600,
    filterFreqEnd: 3200,
    gainPeak: 0.17,
    attackSec: 0.008,
    decaySec: 0.12,
    startAt: t0 + 0.22,
    priority: 3,
    effects,
  });
  engine.playNoise({
    bus: "riser",
    color: "white",
    bpFreqStart: 2200,
    bpFreqEnd: 5000,
    bpQ: 2.5,
    gainPeak: 0.14,
    attackSec: 0.01,
    decaySec: 0.115,
    startAt: t0 + 0.22,
    priority: 2,
    effects,
  });

  // 350ms: 38ms crisp crystalline fracture crack + dark sub thump
  const tCrack = t0 + 0.35;
  engine.playNoise({
    bus: "impactClimax",
    color: "white",
    hpFreq: 3200,
    gainPeak: 0.42,
    attackSec: 0.003,
    decaySec: 0.035,
    startAt: tCrack,
    priority: 4,
    effects,
  });
  for (const f of [1480, 2340]) {
    engine.playTone({
      bus: "impactClimax",
      wave: "sine",
      freqStart: f,
      gainPeak: 0.15,
      attackSec: 0.003,
      decaySec: 0.042,
      startAt: tCrack,
      priority: 3,
      effects,
    });
  }
  engine.playTone({
    bus: "impactClimax",
    wave: "sine",
    freqStart: 110,
    freqEnd: 55,
    freqDurSec: 0.06,
    gainPeak: 0.28,
    attackSec: 0.003,
    decaySec: 0.075,
    startAt: tCrack,
    priority: 4,
    effects,
  });

  // 440ms (50ms micro-gap after crack): deliver real SSR/UR chord
  engine.playSignatureChord(trueRarity, isNew, t0 + 0.44, effects, false);
}

/** M13: Mechanical ex-libris steel imprint stamp (125ms standard / 30ms reducedMotion). */
export function playImprintStamp(engine: SafeAudioEngine): void {
  const offset = engine.isReducedMotion ? 0.03 : 0.125;
  const gainScale = engine.isReducedMotion ? 0.71 : 1.0; // -3 dB in RM
  const t0 = engine.scheduleAt(offset, 3);

  engine.playNoise({
    bus: "impactClimax",
    color: "white",
    bpFreqStart: 3400,
    bpQ: 2.4,
    gainPeak: 0.316 * gainScale,
    attackSec: 0.003,
    decaySec: 0.012,
    startAt: t0,
    priority: 3,
  });
  // 3 inharmonic steel modes (1860 / 2940 / 4420 Hz)
  for (const [freq, dec, g] of [
    [1860, 0.075, 0.14],
    [2940, 0.052, 0.11],
    [4420, 0.034, 0.08],
  ] as const) {
    engine.playTone({
      bus: "impactClimax",
      wave: "sine",
      freqStart: freq,
      filterType: "highpass",
      filterFreqStart: 1200,
      gainPeak: g * gainScale,
      attackSec: 0.003,
      decaySec: dec,
      startAt: t0,
      priority: 3,
    });
  }
  // Card table 1px thud + spring return (+65ms)
  engine.playTone({
    bus: "impactClimax",
    wave: "sine",
    freqStart: 210,
    freqEnd: 78,
    freqDurSec: 0.048,
    gainPeak: 0.22 * gainScale,
    attackSec: 0.003,
    decaySec: 0.048,
    startAt: t0,
    priority: 3,
  });
  engine.playNoise({
    bus: "foil",
    color: "white",
    bpFreqStart: 2800,
    bpQ: 5.0,
    gainPeak: 0.063 * gainScale,
    attackSec: 0.003,
    decaySec: 0.01,
    startAt: t0 + 0.065,
    priority: 1,
  });
}

// ============================================================================
// S5 Scouting Blitz, S7 Original Ult 100%/Q & S8 Equal-Weight Chapter Sounds
// (Explicitly decoupled from packEffects so secondary loops never go mute, A-F4!)
// ============================================================================

/** S5: 3-tier clue paper flip/slide (strictly zero rarity encoding, F7). */
export function playBlitzClueReveal(engine: SafeAudioEngine, tier: 1 | 2 | 3): void {
  const t0 = engine.scheduleAt(0, 1);
  if (tier === 1) {
    engine.playNoise({
      bus: "ui",
      color: "pink",
      bpFreqStart: 950,
      bpFreqEnd: 1400,
      bpQ: 1.4,
      gainPeak: 0.1,
      attackSec: 0.006,
      decaySec: 0.05,
      startAt: t0,
      priority: 1,
    });
  } else if (tier === 2) {
    engine.playNoise({
      bus: "ui",
      color: "pink",
      bpFreqStart: 1150,
      bpFreqEnd: 1700,
      bpQ: 1.5,
      gainPeak: 0.1,
      attackSec: 0.006,
      decaySec: 0.055,
      startAt: t0,
      priority: 1,
    });
    engine.playTone({
      bus: "ui",
      wave: "sine",
      freqStart: 1100,
      gainPeak: 0.045,
      attackSec: 0.004,
      decaySec: 0.025,
      startAt: t0 + 0.012,
      priority: 1,
    });
  } else {
    engine.playNoise({
      bus: "ui",
      color: "pink",
      bpFreqStart: 1350,
      bpFreqEnd: 1950,
      bpQ: 1.6,
      gainPeak: 0.1,
      attackSec: 0.006,
      decaySec: 0.058,
      startAt: t0,
      priority: 1,
    });
    engine.playTone({
      bus: "ui",
      wave: "sine",
      freqStart: 587.33, // D5 soft radar ping
      gainPeak: 0.05,
      attackSec: 0.006,
      decaySec: 0.06,
      startAt: t0 + 0.01,
      priority: 1,
    });
  }
}

/**
 * S5: Answer feedback (Right: D5->F#5[+A5]; Wrong: merged spec warm paper + gentle wood E4->D4 -18 dBFS).
 * Zero shaming buzzer; 0/3 completion never plays ascending fanfare.
 */
export function playBlitzAnswer(
  engine: SafeAudioEngine,
  correct: boolean,
  snipeBonus = false,
): void {
  const t0 = engine.scheduleAt(0, 1);
  if (correct) {
    const notes = [
      { freq: 587.33, wave: "triangle" as const, gain: 0.16, staggerSec: 0, attackSec: 0.006, decaySec: 0.14, lpStart: 2800 },
      { freq: 739.99, wave: "sine" as const, gain: 0.16, staggerSec: 0.055, attackSec: 0.006, decaySec: 0.16, lpStart: 2800 },
    ];
    if (snipeBonus) {
      notes.push({
        freq: 880.0,
        wave: "sine",
        gain: 0.14,
        staggerSec: 0.11,
        attackSec: 0.006,
        decaySec: 0.18,
        lpStart: 3200,
      });
    }
    engine.playChord("ui", notes, t0, 2);
    return;
  }

  // Merged Direction 3 Wrong-Answer Spec: warm cotton paper + soft wooden descending E4 -> D4 (-18 dBFS)
  engine.playNoise({
    bus: "ui",
    color: "pink",
    bpFreqStart: 920,
    bpFreqEnd: 520,
    bpQ: 1.2,
    gainPeak: 0.1, // -20 dBFS
    attackSec: 0.008,
    decaySec: 0.088,
    startAt: t0,
    priority: 1,
  });
  engine.playChord(
    "ui",
    [
      { freq: 329.63, wave: "triangle", gain: 0.12, staggerSec: 0, attackSec: 0.008, decaySec: 0.07, lpStart: 950 },
      { freq: 293.66, wave: "triangle", gain: 0.11, staggerSec: 0.06, attackSec: 0.008, decaySec: 0.08, lpStart: 950 },
    ],
    t0,
    1,
  );
}

/** S5/Binder: Pencil tap + clear A5 ping when adding a wishlist target card. */
export function playWishlistAdd(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 1);
  engine.playNoise({
    bus: "ui",
    color: "white",
    bpFreqStart: 2200,
    bpQ: 2.8,
    gainPeak: 0.08,
    attackSec: 0.003,
    decaySec: 0.018,
    startAt: t0,
    priority: 1,
  });
  engine.playTone({
    bus: "ui",
    wave: "sine",
    freqStart: 880.0, // A5
    gainPeak: 0.089, // -21 dBFS
    attackSec: 0.005,
    decaySec: 0.09,
    startAt: t0 + 0.006,
    priority: 1,
  });
}

/** S7: 100% Original copyright-safe Ult 100% ready chime (staggered +320ms after climax). */
export function playUltReady(engine: SafeAudioEngine, delaySec = 0): void {
  const t0 = engine.scheduleAt(delaySec, 2);
  engine.playTone({
    bus: "impactTier12",
    wave: "triangle",
    freqStart: 293.66,
    freqEnd: 587.33,
    freqDurSec: 0.11,
    filterType: "lowpass",
    filterFreqStart: 1200,
    filterFreqEnd: 3200,
    gainPeak: 0.126, // -18 dBFS
    attackSec: 0.008,
    decaySec: 0.11,
    startAt: t0,
    priority: 3,
  });
  for (const [freq, det] of [
    [587.33, -3],
    [880.0, 0],
    [1174.66, 3],
  ] as const) {
    engine.playTone({
      bus: "impactTier12",
      wave: "triangle",
      freqStart: freq,
      detuneCents: det,
      filterType: "lowpass",
      filterFreqStart: 3600,
      gainPeak: 0.12, // ~ -13 dBFS combined
      attackSec: 0.004,
      decaySec: 0.22,
      startAt: t0 + 0.105,
      priority: 3,
    });
  }
}

/** S7: Press Q to open face-up 3-pick-1 Ult Draft (air push + 3-card fan A4->D5->F#5). */
export function playUltDraftOpen(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 2);
  engine.playNoise({
    bus: "foil",
    color: "white",
    bpFreqStart: 600,
    bpFreqEnd: 2800,
    bpQ: 1.6,
    gainPeak: 0.14,
    attackSec: 0.012,
    decaySec: 0.075,
    startAt: t0,
    priority: 2,
  });
  engine.playTone({
    bus: "foil",
    wave: "sine",
    freqStart: 145,
    freqEnd: 68,
    freqDurSec: 0.075,
    gainPeak: 0.16,
    attackSec: 0.004,
    decaySec: 0.08,
    startAt: t0,
    priority: 2,
  });
  for (const [idx, freq] of [440.0, 587.33, 739.99].entries()) {
    const tc = t0 + 0.09 + idx * 0.065;
    engine.playNoise({
      bus: "ui",
      color: "pink",
      bpFreqStart: 1200,
      bpQ: 1.5,
      gainPeak: 0.09,
      attackSec: 0.004,
      decaySec: 0.035,
      startAt: tc,
      priority: 2,
    });
    engine.playTone({
      bus: "ui",
      wave: "triangle",
      freqStart: freq,
      filterType: "lowpass",
      filterFreqStart: 2600,
      gainPeak: 0.14,
      attackSec: 0.006,
      decaySec: 0.18,
      startAt: tc,
      pan: (idx - 1) * 0.22,
      priority: 2,
    });
  }
}

/** S7: Deferring Ult Draft ("暂缓选择") soft paper fold (-24 dBFS, zero penalty). */
export function playUltDraftDefer(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 1);
  engine.playNoise({
    bus: "ui",
    color: "pink",
    bpFreqStart: 1100,
    bpFreqEnd: 650,
    bpQ: 1.3,
    gainPeak: 0.063,
    attackSec: 0.008,
    decaySec: 0.058,
    startAt: t0,
    priority: 1,
  });
}

/** S8: Single page turn for Chapter / Debrief cards & equal-weight Continue / Stop buttons (<= -23 dBFS). */
export function playChapterPageTurn(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 1);
  engine.playNoise({
    bus: "ui",
    color: "pink",
    bpFreqStart: 750,
    bpFreqEnd: 1100,
    bpQ: 1.2,
    gainPeak: 0.07, // -23 dBFS
    attackSec: 0.01,
    decaySec: 0.065,
    startAt: t0,
    priority: 1,
  });
}
