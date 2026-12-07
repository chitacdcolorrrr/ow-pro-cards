import {
  DEFAULT_PACK_DEFINITIONS,
  ULT_CHARGE_MAX,
  accrueSupplyStacks,
  applyLabOverride,
  applyScoutingBlitzReward,
  bucketLevel,
  bucketSavePacks,
  buildCatalogIndex,
  cancelTear,
  claimUltDraftChoice,
  commitTearAndOpen,
  completeSummary,
  consumeBrowserEntryParams,
  createInitialFsmContext,
  createInitialState,
  decodeColumnarCatalog,
  enterRevealing,
  evaluateTrophies,
  executeCraftRecipe,
  exitOnRouteLeave,
  generateScoutingBlitz,
  generateUltDraftChoices,
  getDebriefUnlockPack,
  getUnlockedFeatures,
  isDebriefUnlocked,
  overrideExperimentArm,
  pickSupplySlot,
  redeemThemePackVoucher,
  refreshSupplyShelf,
  resolveEffectiveOdds,
  resolveExperimentFeatures,
  revealCardAt,
  revealNextFocusCard,
  sanitizeSave,
  scoreScoutingBlitz,
  skipAll,
  startTearing,
  updateTearProgress,
  type CatalogIndex,
  type ColumnarCatalogV1,
  type CommittedState,
  type CraftRecipeId,
  type DreamRosterFormat,
  type DreamRosterSlotKey,
  type EntryContext,
  type ExperimentArms,
  type ExperimentLayerId,
  type PackFsmContext,
  type PlayerCard,
  type ResolvedExperimentFeatures,
  type ScoutingBlitzReward,
  type ScoutingBlitzSession,
  type SessionEndTrigger,
  type SurveyPayload,
  type TearMethod,
  type UltDraftSession,
} from "@ow-pro-cards/core";
import { EffectController, SafeAudioEngine } from "./audio.js";
import { RARITY_META } from "./format.js";
import { StorageAdapter, type StorageStatus } from "./storage.js";
import { TelemetryClient, detectTelemetryContext } from "./telemetry.js";

export type AppRoute =
  | "/"
  | "/supply"
  | "/binder"
  | "/binder/roster"
  | "/honors"
  | "/honors/lab";

export type ActiveModal =
  | null
  | { kind: "rates" }
  | { kind: "save" }
  | { kind: "inspector" }
  | { kind: "card"; card: PlayerCard };

export interface ToastItem {
  id: string;
  key: string;
  message: string;
  count: number;
  tone: "info" | "success" | "warn";
}

function normalizeRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, "") || "/";
  switch (clean) {
    case "/":
    case "/supply":
    case "/binder":
    case "/binder/roster":
    case "/honors":
    case "/honors/lab":
      return clean;
    default:
      return "/";
  }
}

export class AppStore {
  // Core domain & catalog
  catalog = $state<CatalogIndex | null>(null);
  loading = $state(true);
  loadError = $state<string | null>(null);

  // State & FSM
  committed = $state<CommittedState>(createInitialState());
  fsm = $state<PackFsmContext>(createInitialFsmContext(createInitialState()));

  // Navigation & entry context
  entry = $state<EntryContext>({
    returnTarget: { href: "https://tnyh0330.com/projects/ow-cards/", label: "work" },
    isReviewerPreview: false,
    labOverride: false,
    telemetryDryRun: false,
    cleanUrl: "/",
    hadStrippedParams: false,
  });
  route = $state<AppRoute>("/");
  activeModal = $state<ActiveModal>(null);

  // Experiment arms & features
  arms = $state<ExperimentArms>({
    layer_sensory: "B_sweetspot",
    layer_framing: "B_count_up",
    layer_loop: "C_full_zero_deadtime",
  });
  features = $derived<ResolvedExperimentFeatures>(resolveExperimentFeatures(this.arms));
  unlocked = $derived(
    getUnlockedFeatures(this.committed.level, this.committed.totalPacksOpened),
  );

  // Micro-loop active overlays (in-stage, non-blocking)
  ultDraft = $state<UltDraftSession | null>(null);
  ultDraftStartedAt = 0;
  blitzSession = $state<ScoutingBlitzSession | null>(null);
  blitzStartedAt = 0;
  blitzLastReward = $state<ScoutingBlitzReward | null>(null);

  // Visual presentation flags (anticipation / silence dip / overload reversal)
  inPreRevealSilence = $state(false);
  overloadStage = $state<"idle" | "purple" | "cracked">("idle");
  calmReminderDismissed = $state(false);
  debriefUnlockBannerVisible = $state(false);
  debriefManuallyUnlocked = $state(false);

  // Binder deep-filter shortcut (from Honors synergy card click)
  binderSynergyFilter = $state<string | null>(null);

  // Infrastructure & feedback
  storageStatus = $state<StorageStatus>({ memoryOnly: false, warningMessage: null });
  storageWarningDismissed = $state(false);
  toasts = $state<ToastItem[]>([]);
  telemetryRev = $state(0);

  // Single-item micro-survey prompt state
  pendingSurveyPrompt = $state<SurveyPayload["prompt_id"] | null>(null);
  surveySubmittedIds = $state<Record<string, boolean>>({});

  readonly audio = new SafeAudioEngine();
  readonly effects = new EffectController();
  readonly storage: StorageAdapter;
  telemetry: TelemetryClient;

  // Timing trackers for accurate behavioral psychology telemetry
  private lastPullCompletedAt: number | null = null;
  private tearStartedAt = 0;
  private revealStartedAt = 0;
  private lastBatchMaxRarity: string | null = null;
  private lastBatchResetPity = false;
  private returningLocal = false;
  private initialized = false;
  private boundPopstate: (() => void) | null = null;
  private boundPagehide: (() => void) | null = null;
  private boundVisibility: (() => void) | null = null;

  constructor() {
    this.storage = new StorageAdapter((status) => {
      this.storageStatus = status;
    });
    this.telemetry = new TelemetryClient({
      getContext: () =>
        detectTelemetryContext({
          audioOn: !this.committed.preferences.audioMuted,
          fastMode: this.committed.preferences.fastMode,
          returningLocal: this.returningLocal,
        }),
      onChange: () => {
        this.telemetryRev += 1;
      },
    });
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    // 1. Parse ?from=work|lab and ?preview=reviewer and immediately replaceState strip
    if (typeof window !== "undefined") {
      this.entry = consumeBrowserEntryParams(window.location, window.history);
      const initialRoute = this.entry.isReviewerPreview
        ? "/honors/lab"
        : normalizeRoute(window.location.pathname);
      this.route = initialRoute;
      if (this.entry.isReviewerPreview && window.location.pathname !== "/honors/lab") {
        window.history.replaceState(window.history.state, "", "/honors/lab");
      }
    }

    // 2. Load columnar catalog JSON (same-origin immutable asset, ~19.5 KB br)
    try {
      const res = await fetch("/data/catalog-v1.json", { credentials: "omit" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const wire = (await res.json()) as ColumnarCatalogV1;
      const decoded = decodeColumnarCatalog(wire);
      this.catalog = buildCatalogIndex(decoded.cards, decoded.synergies, {
        license: decoded.license,
        attribution: decoded.attribution,
      });
    } catch (err) {
      this.loadError =
        err instanceof Error ? `卡库加载失败：${err.message}` : "卡库加载失败，请刷新重试。";
      this.loading = false;
      return;
    }

    // 3. Hydrate and Valibot-sanitize local game save (ONLY game progress, zero telemetry IDs!)
    const rawSave = this.storage.readRaw();
    let hydrated = createInitialState();
    if (rawSave && this.catalog) {
      const sanitized = sanitizeSave(rawSave, this.catalog);
      if (sanitized.ok) {
        hydrated = sanitized.state;
        this.returningLocal = hydrated.totalPacksOpened > 0;
      }
    }

    // Accrue offline Supply Station stacks on entry
    hydrated = {
      ...hydrated,
      supply: accrueSupplyStacks(hydrated.supply, hydrated.level),
    };

    if (this.entry.labOverride) {
      hydrated = applyLabOverride(hydrated);
      this.debriefManuallyUnlocked = true;
    }

    this.committed = hydrated;
    this.fsm = createInitialFsmContext(hydrated);
    this.audio.setMuted(hydrated.preferences.audioMuted);

    // 4. Initialize pure in-memory TelemetryClient (respects GPC & reviewer dry-run)
    this.telemetry = new TelemetryClient({
      initialDryRun: this.entry.telemetryDryRun,
      initialLabOverride: hydrated.labOverride || this.entry.labOverride,
      initialEnabled: hydrated.preferences.telemetryEnabled,
      getContext: () =>
        detectTelemetryContext({
          audioOn: !this.committed.preferences.audioMuted,
          fastMode: this.committed.preferences.fastMode,
          returningLocal: this.returningLocal,
        }),
      onChange: () => {
        this.telemetryRev += 1;
      },
    });
    this.arms = this.telemetry.getArms();
    this.telemetry.start();
    this.telemetry.emit({
      t_rel_ms: 0,
      type: "session_start",
      save_packs_bucket: bucketSavePacks(hydrated.totalPacksOpened),
      level_bucket: bucketLevel(hydrated.level),
    });

    // 5. Bind lifecycle listeners (popstate + pagehide/visibilitychange flush)
    if (typeof window !== "undefined") {
      this.boundPopstate = () => {
        const nextRoute = normalizeRoute(window.location.pathname);
        if (this.fsm.isNavLocked) {
          window.history.pushState(null, "", this.route);
          return;
        }
        this.leavePackStageIfNeeded();
        this.route = nextRoute;
      };
      window.addEventListener("popstate", this.boundPopstate);

      const handleUnload = (reason: "hidden" | "unload") => {
        this.storage.flush();
        this.emitCheckpoint(reason);
        void this.telemetry.flush("unload");
      };
      this.boundPagehide = () => handleUnload("unload");
      this.boundVisibility = () => {
        if (document.visibilityState === "hidden") {
          handleUnload("hidden");
        }
      };
      window.addEventListener("pagehide", this.boundPagehide);
      document.addEventListener("visibilitychange", this.boundVisibility);
    }

    this.loading = false;
  }

  destroy(): void {
    this.effects.dispose();
    this.telemetry.stop();
    this.storage.flush();
    if (typeof window !== "undefined") {
      if (this.boundPopstate) window.removeEventListener("popstate", this.boundPopstate);
      if (this.boundPagehide) window.removeEventListener("pagehide", this.boundPagehide);
      if (this.boundVisibility)
        document.removeEventListener("visibilitychange", this.boundVisibility);
    }
  }

  // =========================================================================
  // Navigation (ONLY main routes pushState; modals/filters never pollute stack)
  // =========================================================================

  navigate(target: AppRoute): void {
    if (this.fsm.isNavLocked) {
      this.pushToast("nav-locked", "开包结算中，请稍候片刻", "warn");
      return;
    }
    if (target !== "/" && this.route === "/") {
      this.leavePackStageIfNeeded();
    }
    if (target === this.route) return;
    this.route = target;
    if (typeof window !== "undefined") {
      window.history.pushState(null, "", target);
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    if (target === "/supply") {
      this.accrueSupplyNow();
    }
  }

  private leavePackStageIfNeeded(): void {
    this.effects.dispose();
    this.inPreRevealSilence = false;
    this.overloadStage = "idle";
    if (this.fsm.state === "REVEALING" || this.fsm.state === "SUMMARY") {
      const { nextCtx, nextCommitted } = exitOnRouteLeave(this.fsm, this.committed);
      this.fsm = nextCtx;
      this.committed = nextCommitted;
      this.storage.saveImmediate(nextCommitted);
    }
  }

  openModal(modal: ActiveModal): void {
    this.activeModal = modal;
    if (modal?.kind === "rates") {
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "modal_inspect",
        modal: "rates",
        session_packs_so_far: this.fsm.sessionPacksOpened,
      });
    } else if (modal?.kind === "inspector") {
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "modal_inspect",
        modal: "privacy_inspector",
        session_packs_so_far: this.fsm.sessionPacksOpened,
      });
    }
  }

  closeModal(): void {
    this.activeModal = null;
  }

  // =========================================================================
  // Toast Queue (max 2, deduplicated, pointer-events: none below header)
  // =========================================================================

  pushToast(key: string, message: string, tone: ToastItem["tone"] = "info"): void {
    const existing = this.toasts.find((t) => t.key === key);
    if (existing) {
      existing.count += 1;
      existing.message = message;
      this.toasts = [...this.toasts];
      return;
    }
    const id = `${key}_${Date.now()}`;
    const next = [...this.toasts, { id, key, message, count: 1, tone }].slice(-2);
    this.toasts = next;
    setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
    }, 3200);
  }

  // =========================================================================
  // Pack Stage: Selection, Physical Tear, Anticipation, Reveal & Summary
  // =========================================================================

  getTotalPackCount(): number {
    return Object.values(this.committed.inventory).reduce(
      (sum, n) => sum + (n > 0 ? n : 0),
      0,
    );
  }

  getSelectedPackCount(): number {
    return this.committed.inventory[this.committed.selectedPackId] ?? 0;
  }

  selectPack(packId: string): void {
    if (this.fsm.state !== "IDLE") return;
    if (!DEFAULT_PACK_DEFINITIONS.some((p) => p.id === packId)) return;
    this.committed = { ...this.committed, selectedPackId: packId };
    this.audio.playUiTick(this.effects);
    this.storage.saveDebounced(this.committed);
  }

  beginTearDrag(batchPacks = 1): void {
    if (this.fsm.state !== "IDLE" && this.fsm.state !== "SUMMARY") return;
    const packId = this.committed.selectedPackId;
    const stock = this.committed.inventory[packId] ?? 0;
    const safeBatch = Math.min(Math.max(1, batchPacks), Math.min(10, stock));
    if (safeBatch < 1) {
      this.pushToast("no-packs", "当前卡包库存不足", "warn");
      return;
    }
    this.effects.reset();
    this.tearStartedAt = Date.now();
    this.fsm = startTearing(this.fsm, packId, safeBatch);
  }

  updateTear(progress: number): void {
    if (this.fsm.state !== "TEARING") return;
    this.fsm = updateTearProgress(this.fsm, progress);
    this.audio.playTearFriction(progress, this.effects);
  }

  abortTear(): void {
    if (this.fsm.state !== "TEARING") return;
    this.fsm = cancelTear(this.fsm);
  }

  /** Commit tear (drag >= 45%, tap < 6%, Space/Enter key, or quick multi-open). */
  commitTear(method: TearMethod, batchOverride?: number): void {
    if (!this.catalog) return;

    if (this.fsm.state === "IDLE" || this.fsm.state === "SUMMARY") {
      const packId = this.committed.selectedPackId;
      const stock = this.committed.inventory[packId] ?? 0;
      const requested = batchOverride ?? 1;
      const safeBatch = Math.min(Math.max(1, requested), Math.min(10, stock));
      if (safeBatch < 1) {
        this.pushToast("no-packs", "当前卡包库存已空", "warn");
        return;
      }
      this.effects.reset();
      this.tearStartedAt = Date.now();
      this.fsm = startTearing(this.fsm, packId, safeBatch);
    }

    if (this.fsm.state !== "TEARING") return;

    const tearMs = Math.max(0, Date.now() - this.tearStartedAt);
    const prevSsrPity = this.committed.pity.ssrPity;
    const resolvedOdds = resolveEffectiveOdds(
      this.fsm.activePackId ?? this.committed.selectedPackId,
      this.catalog,
    );

    // 1. Atomic RNG commit & IMMEDIATE synchronous localStorage save (crash-safe!)
    const { nextCtx, nextCommitted, batch } = commitTearAndOpen(
      this.fsm,
      this.committed,
      this.catalog,
    );
    this.fsm = nextCtx;
    this.committed = nextCommitted;
    this.storage.saveImmediate(nextCommitted);
    this.audio.playTearSnap(this.effects);

    // 2. Record local-only behavioral observations for 22-pack Psych Debriefing Card
    const now = Date.now();
    const interPullMs =
      this.lastPullCompletedAt !== null ? Math.max(0, now - this.lastPullCompletedAt) : null;
    this.lastPullCompletedAt = now;
    this.lastBatchMaxRarity = batch.maxRarity;
    this.lastBatchResetPity = nextCommitted.pity.ssrPity < prevSsrPity;

    const effectiveMode: "savor" | "fast" = this.committed.preferences.fastMode
      ? "fast"
      : "savor";

    const pSrPlus =
      resolvedOdds.effectiveRates.SR +
      resolvedOdds.effectiveRates.SSR +
      resolvedOdds.effectiveRates.UR;
    const pSsrPlus =
      resolvedOdds.effectiveRates.SSR + resolvedOdds.effectiveRates.UR;
    const pUr = resolvedOdds.effectiveRates.UR;

    this.telemetry.recordDrawSamples(
      batch.cards.map((c) => ({
        pSrPlus,
        pSsrPlus,
        pUr,
        observedRarity: c.card.rarity,
      })),
    );

    // 3. Calculate anticipation + silence cadence (honors fastMode + smartSuspenseProtect + reducedMotion)
    const reducedMotion = this.isReducedMotion();
    const meta = RARITY_META[batch.maxRarity];
    const hasHighNew = batch.cards.some(
      (c) =>
        c.card.rarity === "UR" ||
        (c.card.rarity === "SSR" && c.isNew),
    );
    let anticipationMs = meta.anticipationMs;
    let silenceMs = meta.silenceMs;

    if (reducedMotion) {
      anticipationMs = 120;
      silenceMs = 0;
    } else if (effectiveMode === "fast") {
      if (this.committed.preferences.smartSuspenseProtect && hasHighNew) {
        anticipationMs = batch.maxRarity === "UR" ? 950 : 650;
        silenceMs = batch.maxRarity === "UR" ? 110 : 80;
      } else {
        anticipationMs = 120;
        silenceMs = 0;
      }
    }

    // Check honest positive 18% Overload Reversal on first highlight SSR/UR
    const firstHighlight = batch.cards[batch.highlightIndices[0] ?? 0];
    const hasOverload = Boolean(firstHighlight?.overloadReversal) && !reducedMotion;
    this.overloadStage = hasOverload ? "purple" : "idle";

    this.audio.playAnticipationRiser(
      batch.maxRarity,
      anticipationMs,
      silenceMs,
      this.effects,
    );

    // Emit pack_open_complete telemetry
    this.telemetry.recordPackObservation({
      packOrdinal: this.fsm.sessionPacksOpened,
      tearMethod: effectiveMode === "fast" ? "fast" : method,
      fastMode: effectiveMode === "fast",
      skipped: false,
      batchPacks: batch.batchPacks,
      interPullMs,
      ssrPityBefore: batch.ssrPityBefore,
    });

    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "pack_open_complete",
      pack_id: batch.packId,
      pool_tier: batch.poolTier,
      batch_packs: batch.batchPacks,
      cards_drawn: batch.cardsDrawn,
      mode: effectiveMode,
      tear_method: effectiveMode === "fast" ? "fast" : method,
      tear_ms: tearMs,
      anticipation_ms: anticipationMs,
      inter_pull_ms: interPullMs,
      max_rarity: batch.maxRarity,
      new_n: batch.newCount,
      dup_n: batch.dupCount,
      ssr_pity_before: batch.ssrPityBefore,
      ur_pity_before: batch.urPityBefore,
      skipped: false,
      packs_remaining_after: this.getTotalPackCount(),
    });

    // Check zero-pack reached for Exp 3
    if (this.getTotalPackCount() === 0) {
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "zero_pack_reached",
        session_packs_so_far: this.fsm.sessionPacksOpened,
        dust_balance: nextCommitted.dust,
        ult_charge: nextCommitted.ultCharge,
        market_stacks: nextCommitted.supply.stacks,
        blitz_available: this.features.scoutingBlitzEnabled,
      });
    }

    // Check Pack 22+ debrief auto-unlock window (max(22, firstSsrResetPack + 4))
    if (
      !nextCommitted.debriefUnlockedNotified &&
      isDebriefUnlocked(
        nextCommitted.totalPacksOpened,
        nextCommitted.pity.firstSsrResetPack,
      )
    ) {
      this.debriefUnlockBannerVisible = true;
      this.committed = { ...nextCommitted, debriefUnlockedNotified: true };
      this.storage.saveImmediate(this.committed);
    }

    // Optional single-item micro-survey trigger on first UR (for Exp 3 UR excitement)
    if (
      batch.maxRarity === "UR" &&
      !this.surveySubmittedIds["ur_excitement"]
    ) {
      this.pendingSurveyPrompt = "ur_excitement";
    }

    // Schedule pre-reveal silence dip & transition ANTICIPATING -> REVEALING
    if (silenceMs > 0 && anticipationMs > silenceMs) {
      this.effects.schedule(() => {
        this.inPreRevealSilence = true;
      }, anticipationMs - silenceMs);
    }

    if (hasOverload) {
      this.effects.schedule(() => {
        this.overloadStage = "cracked";
      }, Math.min(350, Math.floor(anticipationMs * 0.5)));
    }

    this.effects.schedule(() => {
      this.inPreRevealSilence = false;
      this.overloadStage = "idle";
      if (this.fsm.state !== "ANTICIPATING") return;
      this.revealStartedAt = Date.now();
      this.fsm = enterRevealing(this.fsm);
      this.audio.playRevealChord(batch.maxRarity, this.effects);

      // Auto-flip N/R cards after short savor rhythm (or instant in fast mode)
      this.scheduleAutoFlipIfApplicable();
    }, anticipationMs);
  }

  private scheduleAutoFlipIfApplicable(): void {
    if (this.fsm.state !== "REVEALING" || !this.fsm.batch) return;
    const nextIdx = this.fsm.batch.highlightIndices.find(
      (idx) => !this.fsm.revealedMask[idx],
    );
    if (nextIdx === undefined) return;
    const rec = this.fsm.batch.cards[nextIdx];
    if (!rec) return;

    const fast = this.committed.preferences.fastMode;
    const shouldAuto =
      rec.card.rarity === "N" ||
      rec.card.rarity === "R" ||
      (fast && rec.card.rarity === "SR");

    if (shouldAuto) {
      const delay = this.isReducedMotion() ? 60 : fast ? 90 : 300;
      this.effects.schedule(() => {
        if (this.fsm.state === "REVEALING" && !this.fsm.revealedMask[nextIdx]) {
          this.flipFocusCard(nextIdx, false);
        }
      }, delay);
    }
  }

  flipFocusCard(cardIndex: number, manual = true): void {
    if (this.fsm.state !== "REVEALING" || !this.fsm.batch) return;
    const rec = this.fsm.batch.cards[cardIndex];
    if (!rec || this.fsm.revealedMask[cardIndex]) return;

    this.audio.playRevealChord(rec.card.rarity, this.effects);
    this.fsm = revealCardAt(this.fsm, this.committed, cardIndex);

    if (manual) {
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "reveal_interaction",
        action: "flip_manual",
        cards_seen_before_skip: this.fsm.presented.revealedCardIndices.length,
        batch_duration_ms: Math.max(0, Date.now() - this.revealStartedAt),
      });
    }

    if (this.fsm.state === "REVEALING") {
      this.scheduleAutoFlipIfApplicable();
    } else if (this.fsm.state === "SUMMARY") {
      this.announceUnlockedTrophies();
    }
  }

  flipNextFocusCard(): void {
    if (this.fsm.state !== "REVEALING" || !this.fsm.batch) return;
    const nextIdx = this.fsm.batch.highlightIndices.find(
      (idx) => !this.fsm.revealedMask[idx],
    );
    if (nextIdx !== undefined) {
      this.flipFocusCard(nextIdx, true);
    } else {
      this.fsm = revealNextFocusCard(this.fsm, this.committed);
    }
  }

  skipReveal(): void {
    if (this.fsm.state !== "ANTICIPATING" && this.fsm.state !== "REVEALING") return;
    const seen = this.fsm.presented.revealedCardIndices.length;
    this.effects.dispose();
    this.inPreRevealSilence = false;
    this.overloadStage = "idle";
    this.fsm = skipAll(this.fsm, this.committed);
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "reveal_interaction",
      action: "skip_all",
      cards_seen_before_skip: seen,
      batch_duration_ms: Math.max(0, Date.now() - this.revealStartedAt),
    });
    this.announceUnlockedTrophies();
  }

  finishSummary(): void {
    if (this.fsm.state !== "SUMMARY") return;
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "reveal_interaction",
      action: "summary_exit",
      cards_seen_before_skip: this.fsm.batch?.cards.length ?? 0,
      batch_duration_ms: Math.max(0, Date.now() - this.revealStartedAt),
    });
    const { nextCtx, nextCommitted } = completeSummary(this.fsm, this.committed);
    this.fsm = nextCtx;
    this.committed = nextCommitted;
    this.storage.saveImmediate(nextCommitted);
  }

  openAgainFromSummary(): void {
    if (this.fsm.state !== "SUMMARY" || !this.fsm.batch) return;
    const packId = this.fsm.batch.packId;
    const prevBatchPacks = this.fsm.batch.batchPacks;
    const stock = this.committed.inventory[packId] ?? 0;
    if (stock < 1) {
      this.finishSummary();
      return;
    }
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "reveal_interaction",
      action: "summary_continue",
      cards_seen_before_skip: this.fsm.batch.cards.length,
      batch_duration_ms: Math.max(0, Date.now() - this.revealStartedAt),
    });
    const nextCount = Math.min(prevBatchPacks, stock);
    this.committed = { ...this.committed, selectedPackId: packId };
    this.commitTear("tap", nextCount);
  }

  private announceUnlockedTrophies(): void {
    const trophies = this.fsm.batch?.unlockedTrophies ?? [];
    if (trophies.length > 0) {
      this.pushToast("trophy", `解锁 ${trophies.length} 项新荣誉奖杯`, "success");
    }
    if (
      this.fsm.batch &&
      this.fsm.batch.leveledUpTo > this.fsm.batch.leveledUpFrom
    ) {
      this.pushToast(
        "level-up",
        `升至 Lv.${this.fsm.batch.leveledUpTo}！已发放确定性升级奖励`,
        "success",
      );
    }
  }

  // =========================================================================
  // Zero-Deadtime Micro-Loops: Ult 3-Pick-1 Draft & 15s Scouting Blitz
  // =========================================================================

  startUltDraft(): void {
    if (!this.catalog || !this.features.ultDraftEnabled) return;
    if (this.committed.ultCharge < ULT_CHARGE_MAX) return;
    if (this.fsm.state !== "IDLE") return;
    this.ultDraft = generateUltDraftChoices(this.committed, this.catalog);
    this.ultDraftStartedAt = Date.now();
    this.audio.playRevealChord("SR", this.effects);
  }

  claimUltDraft(choiceIndex: 0 | 1 | 2): void {
    if (!this.catalog || !this.ultDraft) return;
    const durationMs = Math.max(0, Date.now() - this.ultDraftStartedAt);
    const res = claimUltDraftChoice(
      this.committed,
      this.ultDraft,
      choiceIndex,
      this.catalog,
    );
    this.committed = res.nextCommitted;
    this.fsm = {
      ...this.fsm,
      presented: {
        ...this.fsm.presented,
        level: res.nextCommitted.level,
        xp: res.nextCommitted.xp,
        dust: res.nextCommitted.dust,
        prisms: res.nextCommitted.prisms,
        ultCharge: res.nextCommitted.ultCharge,
      },
    };
    this.ultDraft = null;
    this.storage.saveImmediate(res.nextCommitted);
    this.audio.playRevealChord(res.chosenCard.rarity, this.effects);
    this.pushToast(
      "ult-claim",
      `终极选秀收入 ${res.chosenCard.handle} (${res.chosenCard.rarity})${res.isNew ? " NEW!" : ""}`,
      "success",
    );
    this.telemetry.recordMicroLoopObservation({ loopType: "ult_draft" });
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "micro_loop_action",
      loop_type: "ult_draft",
      duration_ms: durationMs,
      outcome_score: 100,
      packs_earned: 0,
    });
  }

  startScoutingBlitz(): void {
    if (!this.catalog || !this.features.scoutingBlitzEnabled) return;
    this.blitzLastReward = null;
    this.blitzSession = generateScoutingBlitz(this.catalog);
    this.blitzStartedAt = Date.now();
    this.audio.playUiTick(this.effects);
  }

  finishScoutingBlitz(answers: ["A" | "B", "A" | "B", "A" | "B"]): ScoutingBlitzReward | null {
    if (!this.blitzSession) return null;
    const durationMs = Math.max(0, Date.now() - this.blitzStartedAt);
    const reward = scoreScoutingBlitz(this.blitzSession, answers);
    const nextCommitted = applyScoutingBlitzReward(this.committed, reward);
    this.committed = nextCommitted;
    this.fsm = {
      ...this.fsm,
      presented: {
        ...this.fsm.presented,
        dust: nextCommitted.dust,
        ultCharge: nextCommitted.ultCharge,
      },
    };
    this.blitzSession = null;
    this.blitzLastReward = reward;
    this.storage.saveImmediate(nextCommitted);
    this.audio.playRevealChord(reward.correctCount === 3 ? "SR" : "R", this.effects);
    this.pushToast(
      "blitz-done",
      `球探速判 ${reward.correctCount}/3：+${reward.corePacksEarned} 基础包 · +${reward.ultChargeEarned}% 充能`,
      "success",
    );
    this.telemetry.recordMicroLoopObservation({ loopType: "scouting_blitz" });
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "micro_loop_action",
      loop_type: "scouting_blitz",
      duration_ms: durationMs,
      outcome_score: Math.round((reward.correctCount / 3) * 100),
      packs_earned: reward.corePacksEarned,
    });
    return reward;
  }

  // =========================================================================
  // Supply Station, Dust Crafting & Theme Vouchers (/supply)
  // =========================================================================

  accrueSupplyNow(): void {
    const nextSupply = accrueSupplyStacks(this.committed.supply, this.committed.level);
    if (nextSupply.stacks !== this.committed.supply.stacks) {
      this.committed = { ...this.committed, supply: nextSupply };
      this.storage.saveDebounced(this.committed);
    }
  }

  pickSupply(slotIndex: number): void {
    try {
      const res = pickSupplySlot(this.committed, slotIndex);
      this.committed = res.nextCommitted;
      this.syncPresentedBalances();
      this.storage.saveImmediate(res.nextCommitted);
      this.audio.playUiTick(this.effects);
      const packName =
        DEFAULT_PACK_DEFINITIONS.find((p) => p.id === res.grantedPackId)?.name ??
        res.grantedPackId;
      this.pushToast("supply-pick", `补给入库：${packName} ×1`, "success");
      this.telemetry.recordMicroLoopObservation({ loopType: "market_pick" });
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "micro_loop_action",
        loop_type: "market_pick",
        duration_ms: 0,
        outcome_score: 100,
        packs_earned: 1,
      });
    } catch (err) {
      this.pushToast("supply-err", err instanceof Error ? err.message : "补给领取失败", "warn");
    }
  }

  refreshSupply(): void {
    try {
      const next = refreshSupplyShelf(this.committed);
      this.committed = next;
      this.storage.saveDebounced(next);
      this.audio.playUiTick(this.effects);
      this.pushToast("supply-refresh", "已刷新新一轮 6 选 2 补给货架", "info");
    } catch (err) {
      this.pushToast("supply-err", err instanceof Error ? err.message : "暂无法刷新", "warn");
    }
  }

  craft(
    recipeId: CraftRecipeId,
    options?: { targetPackId?: string; targetCardId?: string },
  ): PlayerCard | null {
    if (!this.catalog) return null;
    try {
      const res = executeCraftRecipe(this.committed, recipeId, this.catalog, options);
      this.committed = res.nextCommitted;
      this.syncPresentedBalances();
      this.storage.saveImmediate(res.nextCommitted);
      this.audio.playRevealChord(res.grantedCard ? res.grantedCard.rarity : "R", this.effects);
      if (res.grantedCard) {
        this.pushToast(
          "craft-card",
          `锻造获得 ${res.grantedCard.handle} (${res.grantedCard.rarity})`,
          "success",
        );
      } else if (res.grantedPackId) {
        const name =
          DEFAULT_PACK_DEFINITIONS.find((p) => p.id === res.grantedPackId)?.name ??
          res.grantedPackId;
        this.pushToast("craft-pack", `兑换成功：${name} ×1`, "success");
      }
      const loopType = recipeId === "recast-unowned-ur" ? "ur_recast" : "dust_craft";
      this.telemetry.recordMicroLoopObservation({ loopType });
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "micro_loop_action",
        loop_type: loopType,
        duration_ms: 0,
        outcome_score: 100,
        packs_earned: res.grantedPackId ? 1 : 0,
      });
      return res.grantedCard ?? null;
    } catch (err) {
      this.pushToast("craft-err", err instanceof Error ? err.message : "兑换失败", "warn");
      return null;
    }
  }

  redeemVoucher(targetPackId: string): void {
    try {
      const next = redeemThemePackVoucher(this.committed, targetPackId);
      this.committed = next;
      this.storage.saveImmediate(next);
      this.audio.playUiTick(this.effects);
      this.pushToast("voucher", "已兑换 1 个自选主题包", "success");
    } catch (err) {
      this.pushToast("voucher-err", err instanceof Error ? err.message : "兑换失败", "warn");
    }
  }

  // =========================================================================
  // Binder, Favorites & 5v5/6v6 Dream Roster (/binder & /binder/roster)
  // =========================================================================

  toggleFavorite(cardId: string): void {
    const exists = this.committed.favorites.includes(cardId);
    const nextFavs = exists
      ? this.committed.favorites.filter((id) => id !== cardId)
      : [...this.committed.favorites, cardId];
    this.committed = { ...this.committed, favorites: nextFavs };
    this.storage.saveDebounced(this.committed);
  }

  setRosterSlot(slot: DreamRosterSlotKey, cardId: string | null): void {
    if (!this.catalog) return;
    const nextRoster = {
      ...this.committed.roster,
      slots: { ...this.committed.roster.slots, [slot]: cardId },
    };
    const draft: CommittedState = {
      ...this.committed,
      updatedAt: Date.now(),
      roster: nextRoster,
    };
    const evalRes = evaluateTrophies(draft, this.catalog, ["roster"]);
    this.committed = { ...draft, trophies: evalRes.nextTrophies };
    this.storage.saveDebounced(this.committed);
    if (cardId) {
      this.audio.playUiTick(this.effects);
      this.telemetry.recordMicroLoopObservation({ loopType: "roster_slot" });
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "micro_loop_action",
        loop_type: "roster_slot",
        duration_ms: 0,
        outcome_score: 100,
        packs_earned: 0,
      });
    }
    if (evalRes.newlyUnlocked.length > 0) {
      this.pushToast("trophy", "解锁「梦之队集结」奖杯！", "success");
    }
  }

  setRosterFormat(format: DreamRosterFormat): void {
    this.committed = {
      ...this.committed,
      roster: { ...this.committed.roster, format },
    };
    this.storage.saveDebounced(this.committed);
  }

  jumpToBinderSynergy(synergyId: string): void {
    this.binderSynergyFilter = synergyId;
    this.navigate("/binder");
  }

  // =========================================================================
  // Pacing Controls, Lab Sandbox, Debriefing & Save Import/Export
  // =========================================================================

  toggleMute(): void {
    const nextMuted = !this.committed.preferences.audioMuted;
    this.audio.setMuted(nextMuted);
    this.committed = {
      ...this.committed,
      preferences: { ...this.committed.preferences, audioMuted: nextMuted },
    };
    this.storage.saveDebounced(this.committed);
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "pacing_control_toggle",
      control: "audio_mute",
      new_state: nextMuted,
      session_packs_so_far: this.fsm.sessionPacksOpened,
    });
  }

  toggleFastMode(): void {
    if (!this.unlocked.fastMode) {
      this.pushToast("fast-lock", "开启第 5 包或升至 Lv.5 后解锁极速模式", "info");
      return;
    }
    const nextFast = !this.committed.preferences.fastMode;
    this.committed = {
      ...this.committed,
      preferences: { ...this.committed.preferences, fastMode: nextFast },
    };
    this.storage.saveDebounced(this.committed);
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "pacing_control_toggle",
      control: "turbo_mode",
      new_state: nextFast,
      session_packs_so_far: this.fsm.sessionPacksOpened,
    });
  }

  toggleSmartSuspense(): void {
    const next = !this.committed.preferences.smartSuspenseProtect;
    this.committed = {
      ...this.committed,
      preferences: { ...this.committed.preferences, smartSuspenseProtect: next },
    };
    this.storage.saveDebounced(this.committed);
  }

  setTelemetryEnabled(next: boolean): void {
    this.telemetry.setEnabled(next);
    this.committed = {
      ...this.committed,
      preferences: { ...this.committed.preferences, telemetryEnabled: next },
    };
    this.storage.saveDebounced(this.committed);
    this.pushToast(
      "telemetry-toggle",
      next ? "已开启匿名实验记录" : "已关闭匿名实验记录（后续 0 网络请求）",
      "info",
    );
  }

  resetAnonSessionId(): void {
    const nextArms = this.telemetry.resetSessionId();
    this.arms = nextArms;
    this.pushToast("sid-reset", "已重置纯内存匿名会话 ID（0 字节终端存储）", "info");
  }

  isDebriefAvailable(): boolean {
    return (
      this.debriefManuallyUnlocked ||
      this.entry.isReviewerPreview ||
      isDebriefUnlocked(
        this.committed.totalPacksOpened,
        this.committed.pity.firstSsrResetPack,
      )
    );
  }

  getDebriefThreshold(): number {
    return getDebriefUnlockPack(this.committed.pity.firstSsrResetPack);
  }

  unlockDebriefEarly(): void {
    this.debriefManuallyUnlocked = true;
    this.committed = applyLabOverride(this.committed);
    this.telemetry.setLabOverride();
    this.storage.saveImmediate(this.committed);
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "modal_inspect",
      modal: "psych_debrief",
      session_packs_so_far: this.fsm.sessionPacksOpened,
    });
  }

  switchSandboxArm(layerId: ExperimentLayerId, armId: string): void {
    const { nextArms } = overrideExperimentArm(this.arms, layerId, armId);
    this.arms = nextArms;
    this.committed = applyLabOverride(this.committed);
    this.telemetry.setArms(nextArms);
    this.storage.saveImmediate(this.committed);
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "modal_inspect",
      modal: "lab_override",
      session_packs_so_far: this.fsm.sessionPacksOpened,
    });
    this.pushToast("sandbox", `沙盒已切至 ${armId}（已标 lab_override 隔离统计）`, "info");
  }

  async submitMicroSurvey(
    promptId: SurveyPayload["prompt_id"],
    score: 1 | 2 | 3 | 4 | 5,
    stopReasonCode?: SurveyPayload["stop_reason_code"],
  ): Promise<boolean> {
    const res = await this.telemetry.submitSurvey({
      promptId,
      score,
      packsAtSubmit: this.committed.totalPacksOpened,
      stopReasonCode,
    });
    this.surveySubmittedIds = { ...this.surveySubmittedIds, [promptId]: true };
    if (this.pendingSurveyPrompt === promptId) {
      this.pendingSurveyPrompt = null;
    }
    this.pushToast(
      "survey",
      res.dryRun ? "已记录（评审只读模式未写入 D1）" : "感谢反馈！匿名评分已提交",
      "success",
    );
    return res.ok;
  }

  exportSaveJson(): string {
    return JSON.stringify(this.committed, null, 2);
  }

  importSaveJson(rawText: string): { ok: boolean; summary: string } {
    if (!this.catalog) {
      return { ok: false, summary: "卡库尚未加载完成。" };
    }
    const res = sanitizeSave(rawText, this.catalog);
    if (!res.ok) {
      return { ok: false, summary: `导入被拒绝（${res.errorCode}）：${res.message}` };
    }
    this.effects.dispose();
    this.committed = res.state;
    this.fsm = createInitialFsmContext(res.state);
    this.audio.setMuted(res.state.preferences.audioMuted);
    this.storage.saveImmediate(res.state);

    const ignoredCount =
      res.warnings.ignoredCardIds.length + res.warnings.ignoredPackIds.length;
    const clampedCount =
      res.warnings.clampedFields.length + res.warnings.clampedTimestamps.length;
    const parts: string[] = ["存档导入成功"];
    if (ignoredCount > 0) parts.push(`已自动过滤 ${ignoredCount} 条失效条目`);
    if (clampedCount > 0) parts.push(`已钳制 ${clampedCount} 项越界数值/时间戳`);
    return { ok: true, summary: parts.join("；") + "。" };
  }

  resetLocalSave(): void {
    this.effects.dispose();
    this.storage.clear();
    const fresh = createInitialState();
    this.committed = this.entry.labOverride ? applyLabOverride(fresh) : fresh;
    this.fsm = createInitialFsmContext(this.committed);
    this.ultDraft = null;
    this.blitzSession = null;
    this.blitzLastReward = null;
    this.storage.saveImmediate(this.committed);
    this.pushToast("save-reset", "已重置本地游戏进度（初始 6 包）", "info");
  }

  private emitCheckpoint(reason: "periodic" | "hidden" | "unload"): void {
    let endTrigger: SessionEndTrigger = "normal";
    if (this.getTotalPackCount() === 0) {
      endTrigger = "zero_pack";
    } else if (this.lastBatchMaxRarity === "UR") {
      endTrigger = "post_ur";
    } else if (this.lastBatchResetPity) {
      endTrigger = "post_pity";
    }
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "session_checkpoint",
      active_duration_sec: Math.floor(this.telemetry.getRelativeMs() / 1000),
      total_packs_opened: this.fsm.sessionPacksOpened,
      total_blitz_played: this.committed.totalBlitzPlayed,
      end_trigger: endTrigger,
      final_ssr_pity: this.committed.pity.ssrPity,
      final_ur_pity: this.committed.pity.urPity,
      reason,
    });
  }

  private syncPresentedBalances(): void {
    this.fsm = {
      ...this.fsm,
      presented: {
        ...this.fsm.presented,
        level: this.committed.level,
        xp: this.committed.xp,
        dust: this.committed.dust,
        prisms: this.committed.prisms,
        ultCharge: this.committed.ultCharge,
      },
    };
  }

  isReducedMotion(): boolean {
    if (this.committed.preferences.reducedMotionOverride !== null) {
      return this.committed.preferences.reducedMotionOverride;
    }
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    return false;
  }
}

export const appStore = new AppStore();
