import type { SafeAudioEngine } from "./audio-core.js";

/**
 * M14: Heavy warm wax seal stamp for completed Micro-Folios (280ms press standard / 40ms reducedMotion).
 * Uses deterministic brown/pink noise + viscoelastic 128->48 Hz body + 256->96 Hz mobile harmonic + brass fifth D5+A5.
 */
export function playFolioWaxSeal(engine: SafeAudioEngine): void {
  const rm = engine.isReducedMotion;
  const tBase = engine.scheduleAt(0, 3);
  const tPress = tBase + (rm ? 0.04 : 0.28);

  if (!rm) {
    // 0..150ms: Warm wax pooling prelude
    engine.playNoise({
      bus: "impactClimax",
      color: "pink",
      lpFreq: 380,
      bpFreqStart: 380,
      bpFreqEnd: 220,
      bpQ: 1.0,
      gainPeak: 0.05, // -26 dBFS
      attackSec: 0.04,
      decaySec: 0.11,
      startAt: tBase,
      priority: 2,
    });
  }

  // Layer A (280ms / 40ms RM): Viscoelastic compression body (7ms cushioned attack) + 2nd harmonic
  engine.playTone({
    bus: "impactClimax",
    wave: "sine",
    freqStart: 128,
    freqEnd: 48,
    freqDurSec: 0.095,
    gainPeak: 0.355, // -9 dBFS
    attackSec: 0.007,
    decaySec: 0.145,
    startAt: tPress,
    priority: 4,
  });
  engine.playTone({
    bus: "impactClimax",
    wave: "sine",
    freqStart: 256,
    freqEnd: 96,
    freqDurSec: 0.095,
    gainPeak: 0.14, // -17 dBFS mobile harmonic
    attackSec: 0.007,
    decaySec: 0.12,
    startAt: tPress,
    priority: 3,
  });

  // Layer B: Warm wax squish (brown noise, strictly no >2kHz harsh crispness)
  engine.playNoise({
    bus: "impactClimax",
    color: "brown",
    lpFreq: 900,
    bpFreqStart: 520,
    bpFreqEnd: 260,
    bpQ: 1.4,
    gainPeak: 0.141, // -17 dBFS
    attackSec: 0.008,
    decaySec: 0.09,
    startAt: tPress,
    priority: 3,
  });

  // Layer C: Warm brass stamp tail (D5 + A5)
  engine.playChord(
    "impactClimax",
    [
      { freq: 587.33, wave: "sine", gain: 0.079, staggerSec: 0, attackSec: 0.006, decaySec: 0.24, lpStart: 1600 },
      { freq: 880.0, wave: "sine", gain: 0.068, staggerSec: 0.012, attackSec: 0.006, decaySec: 0.24, lpStart: 1600 },
    ],
    tPress + 0.01,
    3,
  );
}

/**
 * M15: 5v5 Dream Roster D-major pentatonic cascade (<= 980ms total lock-step, +7 st ceiling).
 * 5 cards @ 95ms IOI -> chemistry links @ 110ms IOI (adaptive compression if >=4) -> V->I D-major cadence.
 */
export function playRosterCascade(
  engine: SafeAudioEngine,
  cardCount: number,
  reactionCount: number,
): void {
  const safeCards = Math.min(6, Math.max(1, Math.floor(cardCount)));
  const safeBonds = Math.min(6, Math.max(0, Math.floor(reactionCount)));
  const tBase = engine.scheduleAt(0, 2);

  // Stage 1: Cards stepping left-to-right @ 95ms IOI (D4 -> E4 -> F#4 -> A4 [+7 st cap] -> A4+D3)
  const cardNotes = [293.66, 329.63, 369.99, 440.0, 440.0, 440.0];
  for (let i = 0; i < safeCards; i++) {
    const t = tBase + i * 0.095;
    const pan = engine.isReducedMotion ? 0 : -0.24 + (0.48 * i) / Math.max(1, safeCards - 1);
    engine.playTone({
      bus: "impactTier12",
      wave: "triangle",
      freqStart: cardNotes[i]!,
      filterType: "lowpass",
      filterFreqStart: 1600,
      gainPeak: 0.19, // -14 dBFS
      attackSec: 0.004,
      decaySec: 0.095,
      startAt: t,
      pan,
      priority: 2,
    });
    if (i >= 4) {
      // Warm lower octave D3 support
      engine.playTone({
        bus: "impactTier12",
        wave: "sine",
        freqStart: 146.83,
        gainPeak: 0.075,
        attackSec: 0.005,
        decaySec: 0.11,
        startAt: t,
        pan,
        priority: 2,
      });
    }
  }

  // Stage 2: Chemistry link pentatonic ascent (D5 -> E5 -> F#5 -> A5 hard cap +7 st)
  const bondNotes = [587.33, 659.26, 739.99, 880.0, 880.0, 880.0];
  const bondStepSec =
    safeBonds >= 4 ? Math.min(0.11, Math.floor(280 / (safeBonds - 1)) / 1000) : 0.11;
  let lastBondAt = tBase + (safeCards - 1) * 0.095;

  for (let m = 0; m < safeBonds; m++) {
    const tb = tBase + 0.52 + m * bondStepSec;
    lastBondAt = tb;
    engine.playTone({
      bus: "impactClimax",
      wave: "triangle",
      freqStart: bondNotes[m]!,
      filterType: "lowpass",
      filterFreqStart: 2800,
      gainPeak: 0.22, // -12 dBFS
      attackSec: 0.006,
      decaySec: 0.22,
      startAt: tb,
      priority: 3,
    });
  }

  // Stage 3: Tonic D-major cadence strictly <= 940ms
  const tCad = Math.min(lastBondAt + 0.09, tBase + 0.94);
  engine.playChord(
    "impactClimax",
    [
      { freq: 293.66, wave: "triangle", gain: 0.14, staggerSec: 0, attackSec: 0.01, decaySec: 0.42, lpStart: 2600, pan: -0.18 },
      { freq: 369.99, wave: "triangle", gain: 0.13, staggerSec: 0.018, attackSec: 0.01, decaySec: 0.42, lpStart: 2600, pan: -0.06 },
      { freq: 440.0, wave: "triangle", gain: 0.13, staggerSec: 0.036, attackSec: 0.01, decaySec: 0.42, lpStart: 2600, pan: 0.06 },
      { freq: 587.33, wave: "sine", gain: 0.13, staggerSec: 0.054, attackSec: 0.01, decaySec: 0.42, lpStart: 2600, pan: 0.18 },
    ],
    tCad,
    3,
  );
}

/** M16a: Active CDR forward surge (marimba V->I micro-resolution A4 -> D5, 180ms). */
export function playSupplyCdrAdvance(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 1);
  engine.playChord(
    "ui",
    [
      { freq: 440.0, wave: "triangle", gain: 0.11, staggerSec: 0, attackSec: 0.005, decaySec: 0.09, lpStart: 2200 },
      { freq: 587.33, wave: "triangle", gain: 0.11, staggerSec: 0.065, attackSec: 0.005, decaySec: 0.11, lpStart: 2200 },
    ],
    t0,
    2,
  );
  engine.playNoise({
    bus: "ui",
    color: "pink",
    bpFreqStart: 1200,
    bpFreqEnd: 2000,
    bpQ: 1.5,
    gainPeak: 0.05,
    attackSec: 0.008,
    decaySec: 0.065,
    startAt: t0,
    priority: 1,
  });
}

/** M16b: Supply ticket full-ready chime (single non-looping bell D5 -> A5, 280ms). */
export function playSupplyReady(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 1);
  engine.playChord(
    "ui",
    [
      { freq: 587.33, wave: "sine", gain: 0.14, staggerSec: 0, attackSec: 0.005, decaySec: 0.22, lpStart: 3200 },
      { freq: 880.0, wave: "sine", gain: 0.13, staggerSec: 0.055, attackSec: 0.005, decaySec: 0.22, lpStart: 3200 },
    ],
    t0,
    2,
  );
}

/** M16c: Free 1-slot Keep-One-Door-Open metallic rivet lock/unlock/hold. */
export function playSupplyPinRivet(
  engine: SafeAudioEngine,
  action: "lock" | "unlock" | "hold",
): void {
  const t0 = engine.scheduleAt(0, 1);
  if (action === "lock") {
    for (const freq of [2150, 3420]) {
      engine.playTone({
        bus: "ui",
        wave: "sine",
        freqStart: freq,
        gainPeak: 0.11,
        attackSec: 0.003,
        decaySec: 0.026,
        startAt: t0,
        priority: 2,
      });
    }
    engine.playTone({
      bus: "ui",
      wave: "sine",
      freqStart: 240,
      freqEnd: 140,
      freqDurSec: 0.028,
      gainPeak: 0.13,
      attackSec: 0.003,
      decaySec: 0.032,
      startAt: t0,
      priority: 2,
    });
  } else if (action === "unlock") {
    engine.playTone({
      bus: "ui",
      wave: "sine",
      freqStart: 1680,
      gainPeak: 0.09,
      attackSec: 0.003,
      decaySec: 0.022,
      startAt: t0,
      priority: 1,
    });
    engine.playTone({
      bus: "ui",
      wave: "sine",
      freqStart: 180,
      freqEnd: 240,
      freqDurSec: 0.024,
      gainPeak: 0.09,
      attackSec: 0.003,
      decaySec: 0.026,
      startAt: t0,
      priority: 1,
    });
  } else {
    engine.playTone({
      bus: "ui",
      wave: "sine",
      freqStart: 1900,
      gainPeak: 0.063,
      attackSec: 0.003,
      decaySec: 0.015,
      startAt: t0,
      priority: 1,
    });
  }
}

/** M16d: Rested Harvest inn-parcel unwrap (kraft paper pink noise + warm wood F#4+A4). */
export function playRestedHarvestUnwrap(engine: SafeAudioEngine): void {
  const t0 = engine.scheduleAt(0, 1);
  engine.playNoise({
    bus: "ui",
    color: "pink",
    bpFreqStart: 900,
    bpFreqEnd: 1550,
    bpQ: 1.3,
    gainPeak: 0.14,
    attackSec: 0.012,
    decaySec: 0.16,
    startAt: t0,
    priority: 2,
  });
  engine.playChord(
    "ui",
    [
      { freq: 369.99, wave: "triangle", gain: 0.11, staggerSec: 0.04, attackSec: 0.01, decaySec: 0.19, lpStart: 1800 },
      { freq: 440.0, wave: "triangle", gain: 0.11, staggerSec: 0.075, attackSec: 0.01, decaySec: 0.19, lpStart: 1800 },
    ],
    t0,
    2,
  );
}
