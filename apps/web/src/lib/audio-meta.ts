import type {
  ChordNoteSpec,
  EffectController,
  FoleyBodyLayer,
  FoleyNoiseLayer,
  SafeAudioEngine,
  VoiceHandle,
} from "./audio-core.js";

/** Tracks active M15 cascade voices per engine so rapid re-slotting or clicks cleanly abort without overlap. */
const activeRosterHandles = new WeakMap<SafeAudioEngine, VoiceHandle[]>();

function pushHandle(list: VoiceHandle[], handle: VoiceHandle | null): void {
  if (handle) list.push(handle);
}

/**
 * M14: Heavy warm hot-wax seal ceremony for completed Micro-Folios
 * (0..150ms molten-wax lead-in + 280ms main stamp; reducedMotion: 40ms stamp without lead-in; impactClimax wet ~26%).
 *
 * 7 acoustic tracks packed into 5 composite VoiceHandles:
 *  - Lead-in (skipped in reducedMotion): dual-band molten wax viscous spread (pink+brown) + subtle warm heat resonance
 *  - Main stamp: viscoelastic heavy sub-press (128->48Hz, buffered 7ms attack + iOS +2dB 256->96Hz 2nd harmonic)
 *    + dual-band stereo hot wax outward squeeze (brown+pink BP 520->250Hz, strictly zero >2kHz crackle)
 *    + damped solid antique brass seal contact thud (310->140Hz)
 *    + resonant stereo-unison brass/choir fifth tail (D5 587.33Hz + A5 880.00Hz, LP <= 1600Hz, gentle shimmer halo)
 */
export function playFolioWaxSeal(
  engine: SafeAudioEngine,
  effects?: EffectController,
): void {
  const rm = engine.isReducedMotion;
  const tBase = engine.scheduleAt(0, 3);
  const tPress = tBase + (rm ? 0.04 : 0.28);
  const iosBoost2 = engine.iosNearFieldScale(2.0); // +2.0 dB mobile harmonic compensation on iOS

  // 0..150ms Lead-in: Warm molten wax pooling & brass cylinder descent (omitted in reducedMotion)
  if (!rm) {
    engine.playFoleyStack({
      bus: "impactClimax",
      startAt: tBase,
      earlyRefSend: 0.12,
      priority: 2,
      effects,
      noiseLayers: [
        {
          // Viscous molten wax spread (pink flow)
          color: "pink",
          lpFreq: 380,
          lpFreqEnd: 240,
          bpFreqStart: 380,
          bpFreqEnd: 220,
          bpQ: 1.0,
          gainPeak: 0.056, // ~-25 dBFS warm pool
          attackSec: 0.04,
          decaySec: 0.11,
          stereoSpread: 0.18,
        },
        {
          // Deeper viscous wax rim pool (brown undercurrent)
          color: "brown",
          offsetDelaySec: 0.025,
          lpFreq: 320,
          lpFreqEnd: 180,
          bpFreqStart: 240,
          bpFreqEnd: 145,
          bpQ: 1.1,
          gainPeak: 0.05,
          attackSec: 0.045,
          decaySec: 0.105,
        },
      ],
      bodyLayers: [
        {
          // Subtle warm molten heat sub-resonance
          wave: "sine",
          freqStart: 114,
          freqEnd: 84,
          freqDurSec: 0.135,
          lpFreq: 240,
          gainPeak: 0.044,
          attackSec: 0.042,
          decaySec: 0.108,
        },
      ],
    });
  }

  // Track 1 (Main Stamp): Viscoelastic heavy stamp compression (buffered 7ms attack + mobile 2nd/3rd harmonics)
  engine.playTone({
    bus: "impactClimax",
    wave: "sine",
    freqStart: 128,
    freqEnd: 48,
    freqDurSec: 0.095,
    filterType: "lowpass",
    filterFreqStart: 640,
    filterFreqEnd: 260,
    gainPeak: 0.355, // -9 dBFS sub-bus target
    attackSec: 0.007,
    decaySec: 0.155,
    startAt: tPress,
    pan: 0,
    overtones: [
      {
        // Mobile-audible 256 -> 96 Hz 2nd harmonic (+2 dB boost on iOS)
        ratio: 2.0,
        gain: 0.4 * iosBoost2,
        wave: "sine",
        decayRatio: 0.82,
        pan: 0,
      },
      {
        // Subtle damped desk-weight 3rd partial
        ratio: 3.0,
        gain: 0.11 * iosBoost2,
        wave: "triangle",
        decayRatio: 0.55,
        pan: 0,
      },
    ],
    priority: 4,
    effects,
  });

  // Tracks 2 & 3 (Main Stamp): Dual-band stereo hot wax outward squeeze + solid antique brass contact thud
  engine.playFoleyStack({
    bus: "impactClimax",
    startAt: tPress,
    earlyRefSend: 0.18,
    priority: 3,
    effects,
    noiseLayers: [
      {
        // Heavy viscous brown squeeze (strictly < 900Hz, zero >2kHz crackle!)
        color: "brown",
        lpFreq: 860,
        lpFreqEnd: 380,
        bpFreqStart: 520,
        bpFreqEnd: 250,
        bpQ: 1.4,
        gainPeak: 0.175,
        attackSec: 0.008,
        decaySec: 0.095,
        stereoSpread: 0.26,
      },
      {
        // Warm molten wax lip spread (pink cushion, strictly < 1kHz)
        color: "pink",
        offsetDelaySec: 0.006,
        lpFreq: 980,
        lpFreqEnd: 440,
        bpFreqStart: 620,
        bpFreqEnd: 280,
        bpQ: 1.25,
        gainPeak: 0.095,
        attackSec: 0.01,
        decaySec: 0.09,
        stereoSpread: 0.32,
      },
    ],
    bodyLayers: [
      {
        // Antique solid brass seal contact thud (damped warm mid-low body)
        timbre: "brass",
        wave: "triangle",
        freqStart: 310,
        freqEnd: 140,
        freqDurSec: 0.042,
        lpFreq: 880,
        gainPeak: 0.14,
        attackSec: 0.006,
        decaySec: 0.072,
      },
      {
        // Secondary damped brass collar resonance
        wave: "sine",
        freqStart: 465,
        freqEnd: 293.66,
        freqDurSec: 0.034,
        lpFreq: 1100,
        gainPeak: 0.06,
        attackSec: 0.006,
        decaySec: 0.058,
      },
    ],
  });

  // Track 4 (Main Stamp Tail): Resonant antique brass fifth overtone halo (D5 + A5, LP <= 1600Hz, D >= 240ms)
  engine.playChord(
    "impactClimax",
    [
      {
        freq: 587.33, // D5
        wave: "sine",
        timbre: "brass",
        gain: 0.125,
        staggerSec: 0,
        attackSec: 0.007,
        decaySec: 0.34,
        lpStart: 1580,
        lpEnd: 920,
        filterQ: 0.9,
        pan: -0.08,
        unisonCents: 6.5,
        stereoWidth: 0.22,
        subGain: 0.36, // Warm D4 brass undertone
        fmRatio: 2.0,
        fmDepthHz: 22,
        fmDecaySec: 0.036,
        earlyRefSend: 0.24,
        shimmerSend: 0.24,
      },
      {
        freq: 880.0, // A5
        wave: "sine",
        timbre: "choir",
        gain: 0.105,
        staggerSec: 0.014,
        attackSec: 0.008,
        decaySec: 0.38,
        lpStart: 1580,
        lpEnd: 980,
        filterQ: 0.85,
        pan: 0.08,
        unisonCents: 7.5,
        stereoWidth: 0.24,
        overtones: [
          { ratio: 1.0, gain: 0.38, wave: "sine", detuneCents: 3.5, pan: -0.26 },
        ],
        earlyRefSend: 0.26,
        shimmerSend: 0.26,
      },
    ],
    tPress + 0.01,
    3,
    effects,
    "wax_brass",
  );
}

/**
 * M15 Abort Helper: Immediately interrupts an in-flight Dream Roster cascade on click
 * and optionally resolves it with a crisp 120ms D-major tonic settle (D4 + A4 + D5).
 */
export function abortRosterCascade(
  engine: SafeAudioEngine,
  playSettle = true,
): void {
  const handles = activeRosterHandles.get(engine);
  if (handles) {
    for (const h of handles) {
      if (!h.ended) h.abort(0.01);
    }
    activeRosterHandles.delete(engine);
  }
  if (!playSettle || engine.isMuted()) return;

  const t0 = engine.scheduleAt(0, 1);
  engine.playChord(
    "impactClimax",
    [
      {
        freq: 293.66, // D4 + centered D3 anchor
        wave: "triangle",
        timbre: "wood",
        gain: 0.175,
        staggerSec: 0,
        attackSec: 0.005,
        decaySec: 0.115,
        lpStart: 2200,
        lpEnd: 1350,
        pan: -0.12,
        subGain: 0.38,
        earlyRefSend: 0.16,
      },
      {
        freq: 440.0, // A4
        wave: "triangle",
        timbre: "choir",
        gain: 0.15,
        staggerSec: 0.008,
        attackSec: 0.005,
        decaySec: 0.11,
        lpStart: 2200,
        lpEnd: 1400,
        pan: 0,
        earlyRefSend: 0.18,
      },
      {
        freq: 587.33, // D5
        wave: "sine",
        timbre: "glass",
        gain: 0.16,
        staggerSec: 0.014,
        attackSec: 0.005,
        decaySec: 0.105,
        lpStart: 2400,
        lpEnd: 1550,
        pan: 0.12,
        fmRatio: 2.0,
        fmIndex: 0.3,
        fmDecaySec: 0.024,
        earlyRefSend: 0.2,
        shimmerSend: 0.16,
      },
    ],
    t0,
    3,
    undefined,
    "roster_settle",
  );
}

/**
 * M15: 5v5 / 6v6 Dream Team D-major pentatonic cascade (<= 980ms total lock-step, +7 st hard cap, zero semitone roughness).
 * Class II isochronous scheduling; abortable on click via abortRosterCascade() or EffectController.
 *
 * Engineered to stay STRICTLY <= MAX_VOICES (16) even across full synchronous 6v6 lookahead scheduling
 * by bundling all Stage-1 card felt-flicks + wooden desk knocks + Stage-2 silk air wake into 1 composite FoleyStack!
 *
 * 3-stage multi-track arrangement:
 *  - Stage 1 (0/95/190/285/380ms, pan -0.24 -> +0.24, locked 0 in RM): rosewood marimba (woodWave + 25% 2nd harmonic + FM mallet knock)
 *    + composite staggered felt card-flick & wooden desk knock + D3 warm octave bloom on card 5+
 *  - Stage 2 (520/630/740/850ms, adaptive compression when k >= 4): crystalline FM glassWave synergy chimes
 *    (D5 -> E5 -> F#5 -> A5 +7 st hard cap) + pure sine shimmer + alternating stereo spread + ER/shimmer aux send
 *  - Stage 3 (min(t_last + 90, 940)ms; 470ms if k=0): lush V->I D-major tonic resolution
 *    (centered D3 foundation + stereo unison brass/choir D4+F#4+A4 + FM glass/prism bell crown D5)
 */
export function playRosterCascade(
  engine: SafeAudioEngine,
  cardCount: number,
  reactionCount: number,
  effects?: EffectController,
): void {
  // Cleanly stop any prior overlapping cascade on the same engine (no settle on re-trigger)
  const prev = activeRosterHandles.get(engine);
  if (prev) {
    for (const h of prev) {
      if (!h.ended) h.abort(0.01);
    }
    activeRosterHandles.delete(engine);
  }

  const rm = engine.isReducedMotion;
  const safeCards = Math.min(6, Math.max(1, Math.floor(cardCount)));
  const safeBonds = Math.min(6, Math.max(0, Math.floor(reactionCount)));
  const tBase = engine.scheduleAt(0, 2);
  const handles: VoiceHandle[] = [];

  // Stage 1: Cards stepping left-to-right @ 95ms IOI (D4 -> E4 -> F#4 -> A4 [+7 st cap] -> A4 + D3 octave bloom)
  const cardNotes = [293.66, 329.63, 369.99, 440.0, 440.0, 440.0];
  const foleyNoiseLayers: FoleyNoiseLayer[] = [];
  const foleyBodyLayers: FoleyBodyLayer[] = [];

  for (let i = 0; i < safeCards; i++) {
    const offsetSec = i * 0.095;
    const t = tBase + offsetSec;
    const freq = cardNotes[i]!;
    const pan =
      rm || safeCards <= 1 ? 0 : -0.24 + (0.48 * i) / (safeCards - 1);

    const overtones: Array<{
      ratio: number;
      gain: number;
      wave?: OscillatorType;
      decayRatio?: number;
      pan?: number;
    }> = [
      // Spec 25% 2nd harmonic marimba bar overtone
      { ratio: 2.0, gain: 0.25, wave: "sine", decayRatio: 0.55, pan: 0 },
    ];
    if (i >= 4) {
      // Card 5+: warm centered lower-octave D3 (146.83 Hz) bloom anchoring full formation
      overtones.push({
        ratio: 146.83 / freq,
        gain: 0.42,
        wave: "sine",
        decayRatio: 1.35,
        pan: 0,
      });
    }

    pushHandle(
      handles,
      engine.playFmVoice({
        bus: "impactTier12",
        timbre: "wood",
        carrierWave: "triangle",
        freqStart: freq,
        modRatio: 3.0,
        modIndex: 0.36,
        modEndRatio: 0.03,
        modDecaySec: 0.018,
        filterType: "lowpass",
        filterFreqStart: 1650,
        filterFreqEnd: 1050,
        filterQ: 0.85,
        gainPeak: 0.22, // ~-14 dBFS crisp rosewood marimba
        attackSec: 0.004,
        decaySec: 0.098,
        startAt: t,
        pan,
        overtones,
        earlyRefSend: 0.16,
        priority: 2,
        effects,
      }),
    );

    // Queue staggered soft felt card-flick & wooden desk knock into 1 composite VoiceHandle
    foleyNoiseLayers.push({
      color: "pink",
      offsetDelaySec: offsetSec,
      lpFreq: 1950,
      bpFreqStart: 1150 + i * 90,
      bpFreqEnd: 720,
      bpQ: 1.5,
      gainPeak: 0.068,
      attackSec: 0.0035,
      decaySec: 0.028,
      pan,
    });
    foleyBodyLayers.push({
      offsetDelaySec: offsetSec,
      wave: "sine",
      freqStart: 205 + i * 12,
      freqEnd: 112,
      freqDurSec: 0.022,
      lpFreq: 520,
      gainPeak: 0.072,
      attackSec: 0.003,
      decaySec: 0.026,
      pan,
    });
  }

  // Soft constellation silk air wake at 500ms bundled inside the same FoleyStack (0 extra VoiceHandles!)
  if (safeBonds > 0) {
    foleyNoiseLayers.push({
      color: "pink",
      offsetDelaySec: 0.5,
      lpFreq: 2800,
      bpFreqStart: 1300,
      bpFreqEnd: 2400,
      bpQ: 1.9,
      gainPeak: 0.056,
      attackSec: 0.032,
      decaySec: 0.085,
      stereoSpread: 0.26,
    });
  }

  pushHandle(
    handles,
    engine.playFoleyStack({
      bus: "impactTier12",
      startAt: tBase,
      earlyRefSend: 0.14,
      shimmerSend: safeBonds > 0 ? 0.12 : 0,
      priority: 2,
      effects,
      noiseLayers: foleyNoiseLayers,
      bodyLayers: foleyBodyLayers,
    }),
  );

  // Stage 2: Synergy link pentatonic chimes (D5 -> E5 -> F#5 -> A5 hard cap +7 st)
  const bondNotes = [587.33, 659.26, 739.99, 880.0, 880.0, 880.0];
  const bondStepSec =
    safeBonds >= 4 ? Math.min(0.11, Math.floor(280 / (safeBonds - 1)) / 1000) : 0.11;
  let lastBondAt = tBase + (safeCards - 1) * 0.095;

  for (let m = 0; m < safeBonds; m++) {
    const tb = tBase + 0.52 + m * bondStepSec;
    lastBondAt = tb;
    const freq = bondNotes[m]!;
    const bondPan = rm ? 0 : (m % 2 === 0 ? -1 : 1) * Math.min(0.3, 0.14 + m * 0.05);

    const bondOvertones: Array<{
      ratio: number;
      gain: number;
      wave?: OscillatorType;
      detuneCents?: number;
      decayRatio?: number;
      pan?: number;
    }> = [
      // Pure sine shimmer twin across opposite stereo side
      { ratio: 1.0, gain: 0.38, wave: "sine", detuneCents: 2.5, pan: -bondPan * 0.65 },
      // Crystalline upper halo smoothed by LPF 2800 Hz
      { ratio: 2.0, gain: 0.18, wave: "sine", decayRatio: 0.65, pan: bondPan },
    ];
    if (m >= 4) {
      // 6v6 5th+ bond stays capped at A5 while enriching with supporting D5 harmony
      bondOvertones.push({
        ratio: 587.33 / freq,
        gain: 0.28,
        wave: "sine",
        pan: 0,
      });
    }

    pushHandle(
      handles,
      engine.playFmVoice({
        bus: "impactClimax",
        timbre: "glass",
        carrierWave: "triangle",
        freqStart: freq,
        modRatio: 2.0,
        modIndex: 0.68,
        modEndRatio: 0.04,
        modDecaySec: 0.054,
        filterType: "lowpass",
        filterFreqStart: 2800,
        filterFreqEnd: 1850,
        filterQ: 0.9,
        gainPeak: 0.225, // ~-12 dBFS crystalline bell link
        attackSec: 0.006,
        decaySec: 0.225,
        startAt: tb,
        pan: bondPan,
        unisonDetuneCents: 5,
        stereoWidth: 0.16,
        overtones: bondOvertones,
        earlyRefSend: 0.24,
        shimmerSend: 0.3,
        priority: 3,
        effects,
      }),
    );
  }

  // Stage 3: Lush V->I D-major tonic resolution strictly <= 940ms (470ms when 5 cards & k=0)
  // D3 foundation is embedded as centered subGain inside D4 so even 5v5 (k=4) uses <= 15 total VoiceHandles!
  // For max 6v6 (6 cards + 6 bonds), pack A4 as a 1.5x fifth overtone inside D4 to keep total <= 16 with ZERO eviction!
  const tCad = Math.min(lastBondAt + 0.09, tBase + 0.94);
  const ultraCompact6v6 = safeCards + safeBonds >= 12;

  const cadNotes: ChordNoteSpec[] = [
    {
      // D4 warm unison choir + centered D3 sub-foundation (+ A4 fifth in 6v6 k=6 mode)
      freq: 293.66,
      wave: "triangle",
      timbre: "choir",
      gain: 0.17,
      staggerSec: 0,
      attackSec: 0.01,
      decaySec: 0.45,
      lpStart: 1500,
      lpPeak: 2450,
      lpPeakAt: 0.05,
      lpEnd: 1350,
      filterQ: 1.1,
      pan: -0.18,
      unisonCents: 7.5,
      stereoWidth: 0.16,
      subGain: 0.68, // Centered warm D3 (146.83 Hz) orchestral bed
      overtones: ultraCompact6v6
        ? [{ ratio: 440.0 / 293.66, gain: 0.85, wave: "triangle", timbre: "choir", pan: 0.12 }]
        : undefined,
      earlyRefSend: 0.24,
      shimmerSend: 0.16,
    },
    {
      freq: 369.99, // F#4 warm unison brass third
      wave: "triangle",
      timbre: "brass",
      gain: 0.155,
      staggerSec: 0.018,
      attackSec: 0.01,
      decaySec: 0.44,
      lpStart: 1400,
      lpPeak: 2550,
      lpPeakAt: 0.055,
      lpEnd: 1400,
      filterQ: 1.15,
      pan: -0.04,
      unisonCents: 7.5,
      stereoWidth: 0.16,
      earlyRefSend: 0.24,
      shimmerSend: 0.18,
    },
  ];

  if (!ultraCompact6v6) {
    cadNotes.push({
      freq: 440.0, // A4 warm unison choir fifth
      wave: "triangle",
      timbre: "choir",
      gain: 0.16,
      staggerSec: 0.036,
      attackSec: 0.01,
      decaySec: 0.45,
      lpStart: 1600,
      lpPeak: 2600,
      lpPeakAt: 0.055,
      lpEnd: 1500,
      filterQ: 1.0,
      pan: 0.12,
      unisonCents: 6.5,
      stereoWidth: 0.16,
      earlyRefSend: 0.26,
      shimmerSend: 0.24,
    });
  }

  cadNotes.push({
    // Crisp FM glass/prism bell crown D5
    freq: 587.33,
    wave: "sine",
    timbre: "glass",
    gain: 0.165,
    staggerSec: 0.054,
    attackSec: 0.008,
    decaySec: 0.46,
    lpStart: 2600,
    lpEnd: 1750,
    pan: 0.22,
    unisonCents: 5.5,
    stereoWidth: 0.16,
    fmRatio: 2.0,
    fmIndex: 0.48,
    fmDecaySec: 0.048,
    overtones: [
      {
        ratio: 2.0,
        gain: 0.18,
        wave: "sine",
        timbre: "prism",
        decayRatio: 0.72,
        pan: -0.26,
      },
    ],
    earlyRefSend: 0.28,
    shimmerSend: 0.34,
  });

  const cadHandles = engine.playChord(
    "impactClimax",
    cadNotes,
    tCad,
    4,
    effects,
    "roster_cadence",
  );
  handles.push(...cadHandles);

  if (handles.length > 0) {
    activeRosterHandles.set(engine, handles);
  }
}

/**
 * M16a: Active CDR forward surge (180ms, -19 dBFS, uiBus).
 * Multi-track warm rosewood marimba V->I micro-resolution (A4 -> D5) + wooden knock
 * + ascending paper/air breeze (strictly zero clock ticking!).
 */
export function playSupplyCdrAdvance(
  engine: SafeAudioEngine,
  effects?: EffectController,
): void {
  const t0 = engine.scheduleAt(0, 1);

  // Track 1: Warm rosewood marimba A4 (0ms) + 2nd harmonic + mallet knock
  engine.playFmVoice({
    bus: "ui",
    timbre: "wood",
    carrierWave: "triangle",
    freqStart: 440.0,
    modRatio: 3.0,
    modIndex: 0.3,
    modEndRatio: 0.03,
    modDecaySec: 0.016,
    filterType: "lowpass",
    filterFreqStart: 2200,
    filterFreqEnd: 1300,
    gainPeak: 0.24, // uiBus 0.45 + v0.8 -> ~-22 dBFS (-19 dBFS @ v=1.0)
    attackSec: 0.005,
    decaySec: 0.095,
    startAt: t0,
    pan: -0.09,
    overtones: [{ ratio: 2.0, gain: 0.22, wave: "sine", decayRatio: 0.5, pan: 0 }],
    earlyRefSend: 0.1,
    priority: 2,
    effects,
  });

  // Track 2: Warm rosewood marimba D5 (+65ms, V->I resolution + warm D4 sub-body)
  engine.playFmVoice({
    bus: "ui",
    timbre: "wood",
    carrierWave: "triangle",
    freqStart: 587.33,
    modRatio: 3.0,
    modIndex: 0.28,
    modEndRatio: 0.03,
    modDecaySec: 0.016,
    filterType: "lowpass",
    filterFreqStart: 2200,
    filterFreqEnd: 1350,
    gainPeak: 0.255,
    attackSec: 0.005,
    decaySec: 0.11,
    startAt: t0 + 0.065,
    pan: 0.09,
    subGain: 0.24, // Subtle D4 foundation grounding V->I
    overtones: [{ ratio: 2.0, gain: 0.2, wave: "sine", decayRatio: 0.55, pan: 0 }],
    earlyRefSend: 0.14,
    priority: 2,
    effects,
  });

  // Track 3: Ascending paper/air forward sweep + damped wooden bar resonance
  engine.playFoleyStack({
    bus: "ui",
    startAt: t0,
    priority: 1,
    effects,
    noiseLayers: [
      {
        color: "pink",
        lpFreq: 2500,
        bpFreqStart: 1200,
        bpFreqEnd: 2000,
        bpQ: 1.5,
        gainPeak: 0.12,
        attackSec: 0.008,
        decaySec: 0.068,
        pan: -0.09,
        panEnd: 0.09,
      },
      {
        color: "pink",
        offsetDelaySec: 0.055,
        lpFreq: 2200,
        bpFreqStart: 1500,
        bpFreqEnd: 2150,
        bpQ: 1.8,
        gainPeak: 0.065,
        attackSec: 0.006,
        decaySec: 0.045,
        pan: 0.09,
      },
    ],
    bodyLayers: [
      {
        wave: "sine",
        freqStart: 220,
        freqEnd: 146.83,
        freqDurSec: 0.022,
        lpFreq: 480,
        gainPeak: 0.088,
        attackSec: 0.004,
        decaySec: 0.028,
        pan: -0.06,
      },
    ],
  });
}

/**
 * M16b: Supply ticket full-ready chime (280ms, -16 dBFS, uiBus, single non-looping trigger).
 * Multi-track crystalline chime D5 -> A5 (pure sine + 2nd/3rd bell FM shimmer + stereo halo).
 */
export function playSupplyReady(
  engine: SafeAudioEngine,
  effects?: EffectController,
): void {
  const t0 = engine.scheduleAt(0, 1);

  // Track 1: D5 pure bell core + 2x/3x harmonic FM shimmer
  engine.playFmVoice({
    bus: "ui",
    timbre: "glass",
    carrierWave: "sine",
    freqStart: 587.33,
    modRatio: 2.0,
    modIndex: 0.36,
    modEndRatio: 0.04,
    modDecaySec: 0.038,
    filterType: "lowpass",
    filterFreqStart: 3200,
    filterFreqEnd: 2000,
    gainPeak: 0.26, // uiBus 0.45 + v0.8 -> ~-19 dBFS (-16 dBFS @ v=1.0)
    attackSec: 0.005,
    decaySec: 0.22,
    startAt: t0,
    pan: -0.1,
    unisonDetuneCents: 4.5,
    stereoWidth: 0.14,
    overtones: [
      { ratio: 2.0, gain: 0.31, wave: "sine", decayRatio: 0.68, pan: 0.1 },
      { ratio: 3.0, gain: 0.11, wave: "sine", decayRatio: 0.42, pan: -0.14 },
    ],
    earlyRefSend: 0.2,
    shimmerSend: 0.18,
    priority: 2,
    effects,
  });

  // Track 2: A5 crystalline fifth crown + stereo prism halo (+55ms)
  engine.playFmVoice({
    bus: "ui",
    timbre: "glass",
    carrierWave: "sine",
    freqStart: 880.0,
    modRatio: 2.0,
    modIndex: 0.32,
    modEndRatio: 0.04,
    modDecaySec: 0.034,
    filterType: "lowpass",
    filterFreqStart: 3200,
    filterFreqEnd: 2100,
    gainPeak: 0.245,
    attackSec: 0.005,
    decaySec: 0.22,
    startAt: t0 + 0.055,
    pan: 0.1,
    unisonDetuneCents: 5,
    stereoWidth: 0.16,
    overtones: [
      { ratio: 2.0, gain: 0.26, wave: "sine", timbre: "prism", decayRatio: 0.62, pan: -0.14 },
      { ratio: 1.0, gain: 0.22, wave: "sine", detuneCents: 3, pan: 0.16 },
    ],
    earlyRefSend: 0.22,
    shimmerSend: 0.22,
    priority: 2,
    effects,
  });

  // Track 3: Delicate luminous bell air breath
  engine.playNoise({
    bus: "ui",
    color: "pink",
    hpFreq: 1400,
    lpFreq: 3400,
    bpFreqStart: 2200,
    bpFreqEnd: 2900,
    bpQ: 2.2,
    gainPeak: 0.058,
    attackSec: 0.012,
    decaySec: 0.085,
    startAt: t0 + 0.008,
    stereoSpread: 0.18,
    shimmerSend: 0.16,
    priority: 1,
    effects,
  });
}

/**
 * M16c: Free 1-slot Keep-One-Door-Open forged mechanical rivet lock / unlock / refresh-hold
 * (40ms lock / 32ms unlock / 18ms -24 dBFS hold, uiBus, iOS +1.5 dB near-field transient comp).
 */
export function playSupplyPinRivet(
  engine: SafeAudioEngine,
  action: "lock" | "unlock" | "hold",
  effects?: EffectController,
): void {
  const t0 = engine.scheduleAt(0, 1);
  const iosBoost = engine.iosNearFieldScale(1.5); // +1.5 dB iOS rivet tactile substitute

  if (action === "lock") {
    // Tracks 1 & 2: Dual high-Q forged steel modal ping (2150+3420Hz) + steel contact click + weighted 240->140Hz latch thud
    engine.playModalCluster({
      bus: "ui",
      startAt: t0,
      attackSec: 0.003,
      hpFreq: 1400,
      earlyRefSend: 0.07,
      priority: 2,
      effects,
      partials: [
        { freq: 2150, gain: 0.24 * iosBoost, decaySec: 0.026, wave: "sine", pan: -0.07 },
        { freq: 3420, gain: 0.19 * iosBoost, decaySec: 0.021, wave: "sine", pan: 0.07 },
        { freq: 4960, gain: 0.07 * iosBoost, decaySec: 0.012, wave: "sine", pan: 0 },
      ],
      impactNoise: {
        color: "white",
        hpFreq: 1800,
        bpFreqStart: 3200,
        bpFreqEnd: 2400,
        bpQ: 3.2,
        gainPeak: 0.145 * iosBoost,
        attackSec: 0.003,
        decaySec: 0.012,
      },
      bodyThud: {
        freqStart: 240,
        freqEnd: 140,
        freqDurSec: 0.026,
        wave: "sine",
        lpFreq: 720,
        gainPeak: 0.31, // uiBus 0.45 + v0.8 -> ~-19.5 dBFS (-16 dBFS @ v=1.0)
        attackSec: 0.003,
        decaySec: 0.032,
        secondHarmonicGain: 0.3 * iosBoost,
      },
    });

    // Track 3: Crisp spring seat detent click (+10ms, finishes <= 40ms)
    engine.playFoleyStack({
      bus: "ui",
      startAt: t0 + 0.01,
      priority: 1,
      effects,
      noiseLayers: [
        {
          color: "white",
          hpFreq: 1600,
          bpFreqStart: 2750,
          bpFreqEnd: 2050,
          bpQ: 3.8,
          gainPeak: 0.125 * iosBoost,
          attackSec: 0.003,
          decaySec: 0.014,
          pan: 0.05,
        },
      ],
      bodyLayers: [
        {
          wave: "triangle",
          freqStart: 1320,
          freqEnd: 980,
          freqDurSec: 0.012,
          lpFreq: 2600,
          gainPeak: 0.08 * iosBoost,
          attackSec: 0.003,
          decaySec: 0.015,
        },
      ],
    });
    return;
  }

  if (action === "unlock") {
    // Tracks 1 & 2: Steel latch release modal (1680Hz) + upward unseat mechanical lift (180->240Hz)
    engine.playModalCluster({
      bus: "ui",
      startAt: t0,
      attackSec: 0.003,
      hpFreq: 1200,
      earlyRefSend: 0.06,
      priority: 1,
      effects,
      partials: [
        { freq: 1680, gain: 0.185 * iosBoost, decaySec: 0.02, wave: "sine", pan: 0.05 },
        { freq: 2620, gain: 0.082 * iosBoost, decaySec: 0.014, wave: "sine", pan: -0.05 },
      ],
      bodyThud: {
        freqStart: 180,
        freqEnd: 240,
        freqDurSec: 0.022,
        wave: "sine",
        lpFreq: 680,
        gainPeak: 0.2,
        attackSec: 0.003,
        decaySec: 0.024,
      },
    });

    // Track 3: Reversed airy spring-release breath (finishes <= 32ms)
    engine.playNoise({
      bus: "ui",
      color: "pink",
      hpFreq: 900,
      lpFreq: 3200,
      bpFreqStart: 1350,
      bpFreqEnd: 2450,
      bpQ: 2.0,
      gainPeak: 0.115 * iosBoost,
      attackSec: 0.006,
      decaySec: 0.022,
      startAt: t0,
      priority: 1,
      effects,
    });
    return;
  }

  // "hold": Soft -24 dBFS micro-press confirming pinned slot held firm while other 5 refreshed
  engine.playModalCluster({
    bus: "ui",
    startAt: t0,
    attackSec: 0.003,
    hpFreq: 1200,
    priority: 1,
    effects,
    partials: [
      { freq: 1900, gain: 0.095, decaySec: 0.015, wave: "sine" },
      { freq: 3020, gain: 0.035, decaySec: 0.011, wave: "sine" },
    ],
    bodyThud: {
      freqStart: 200,
      freqEnd: 155,
      freqDurSec: 0.012,
      wave: "sine",
      lpFreq: 520,
      gainPeak: 0.072,
      attackSec: 0.003,
      decaySec: 0.014,
    },
  });
}

/**
 * M16d: Rested Harvest inn-parcel unwrap (260ms, -17 dBFS, uiBus).
 * Tactile 3-point kraft-paper wrap & tear texture (BP 900 -> 1550 -> 700Hz + crisp fold micro-pops)
 * + warm rosewood acoustic third (F#4 + A4) + soft choir warmth (strictly zero alarm/urgency sound!).
 */
export function playRestedHarvestUnwrap(
  engine: SafeAudioEngine,
  effects?: EffectController,
): void {
  const t0 = engine.scheduleAt(0, 1);

  // Tracks 1..3: 3-point kraft-paper unwrap sweep + dual fold micro-pops + warm parcel body
  engine.playFoleyStack({
    bus: "ui",
    startAt: t0,
    earlyRefSend: 0.1,
    priority: 2,
    effects,
    noiseLayers: [
      {
        // Primary kraft-paper tear & open arc: BP 900 -> 1550 -> 700 Hz
        color: "pink",
        lpFreq: 2200,
        bpFreqStart: 900,
        bpFreqMid: 1550,
        bpMidAtRatio: 0.44,
        bpFreqEnd: 700,
        bpQ: 1.3,
        gainPeak: 0.285, // uiBus 0.45 + BP attenuation -> ~-20.5 dBFS (-17 dBFS @ v=1.0)
        attackSec: 0.012,
        decaySec: 0.168,
        stereoSpread: 0.16,
      },
      {
        // Crisp kraft-paper fold micro-pop 1
        color: "pink",
        offsetDelaySec: 0.024,
        lpFreq: 2300,
        bpFreqStart: 1620,
        bpFreqEnd: 1120,
        bpQ: 2.2,
        gainPeak: 0.125,
        attackSec: 0.0035,
        decaySec: 0.024,
        pan: 0.11,
      },
      {
        // Warm paper unfold micro-pop 2
        color: "pink",
        offsetDelaySec: 0.072,
        lpFreq: 1900,
        bpFreqStart: 1280,
        bpFreqEnd: 820,
        bpQ: 1.9,
        gainPeak: 0.105,
        attackSec: 0.004,
        decaySec: 0.032,
        pan: -0.1,
      },
      {
        // Cozy brown paper parcel weight cushion
        color: "brown",
        offsetDelaySec: 0.012,
        lpFreq: 680,
        bpFreqStart: 420,
        bpFreqEnd: 260,
        bpQ: 1.1,
        gainPeak: 0.1,
        attackSec: 0.014,
        decaySec: 0.095,
      },
    ],
    bodyLayers: [
      {
        wave: "sine",
        freqStart: 175,
        freqEnd: 115,
        freqDurSec: 0.026,
        lpFreq: 420,
        gainPeak: 0.088,
        attackSec: 0.005,
        decaySec: 0.034,
      },
    ],
  });

  // Tracks 4 & 5: Warm acoustic wooden third (F#4 + A4) + subtle D4 choir warmth
  engine.playChord(
    "ui",
    [
      {
        freq: 369.99, // F#4
        wave: "triangle",
        timbre: "wood",
        gain: 0.2,
        staggerSec: 0.04,
        attackSec: 0.01,
        decaySec: 0.195,
        lpStart: 1800,
        lpEnd: 1150,
        pan: -0.11,
        fmRatio: 3.0,
        fmIndex: 0.22,
        fmDecaySec: 0.016,
        overtones: [{ ratio: 2.0, gain: 0.2, wave: "sine", decayRatio: 0.5, pan: 0 }],
        earlyRefSend: 0.16,
      },
      {
        freq: 440.0, // A4
        wave: "triangle",
        timbre: "wood",
        gain: 0.205,
        staggerSec: 0.076,
        attackSec: 0.01,
        decaySec: 0.205,
        lpStart: 1800,
        lpEnd: 1200,
        pan: 0.11,
        unisonCents: 4.5,
        stereoWidth: 0.13,
        overtones: [
          // Soft implied D4 choir warmth rounding the inn-parcel embrace
          {
            ratio: 293.66 / 440.0,
            gain: 0.24,
            wave: "sine",
            timbre: "choir",
            decayRatio: 1.0,
            pan: 0,
          },
          { ratio: 2.0, gain: 0.18, wave: "sine", decayRatio: 0.55, pan: 0.08 },
        ],
        earlyRefSend: 0.18,
        shimmerSend: 0.12,
      },
    ],
    t0,
    2,
    effects,
    "harvest_wood",
  );
}

/**
 * S8: Matte hardcover folio page turn for Chapter / Debrief surfaces (<= -23 dBFS, Tier 0 calm, uiBus).
 * Dual-band soft paper air glide + gentle spine settle; 100% identical neutral equal-weight cue
 * for both "Continue next chapter" and "Stop happily with highlights".
 */
export function playChapterPageTurn(
  engine: SafeAudioEngine,
  effects?: EffectController,
): void {
  const t0 = engine.scheduleAt(0, 1);

  engine.playFoleyStack({
    bus: "ui",
    startAt: t0,
    earlyRefSend: 0.04,
    priority: 1,
    effects,
    noiseLayers: [
      {
        // Upper matte paper page-turn air glide (750 -> 1100 Hz)
        color: "pink",
        lpFreq: 1450,
        bpFreqStart: 750,
        bpFreqEnd: 1100,
        bpQ: 1.15,
        gainPeak: 0.42, // uiBus 0.45 + BP attenuation -> ~-28 dBFS (-25 dBFS @ v=1.0, strictly <= -23 dBFS!)
        attackSec: 0.012,
        decaySec: 0.068,
        pan: 0,
      },
      {
        // Lower heavy cotton-paper sheet whisper (420 -> 620 Hz)
        color: "brown",
        offsetDelaySec: 0.004,
        lpFreq: 900,
        bpFreqStart: 420,
        bpFreqEnd: 620,
        bpQ: 1.05,
        gainPeak: 0.24,
        attackSec: 0.014,
        decaySec: 0.062,
        pan: 0,
      },
    ],
    bodyLayers: [
      {
        // Gentle hardcover spine settle (finishes <= 88ms)
        offsetDelaySec: 0.036,
        wave: "sine",
        freqStart: 122,
        freqEnd: 88,
        freqDurSec: 0.032,
        lpFreq: 240,
        gainPeak: 0.032,
        attackSec: 0.008,
        decaySec: 0.044,
        pan: 0,
      },
    ],
  });
}
