import {
  DEFAULT_PACK_DEFINITIONS,
  RARITY_ORDER,
  ULT_CHARGE_MAX,
  accrueSupplyStacks,
  acknowledgeChapterMilestone,
  applyLabOverride,
  buildCatalogIndex,
  cancelTear,
  commitTearAndOpen,
  completeSummary,
  consumeBrowserEntryParams,
  createInitialFsmContext,
  decodeColumnarCatalog,
  enterRevealing,
  enterSummaryFromClimax,
  evaluateTearRelease,
  exitOnRouteLeave,
  getDebriefUnlockPack,
  getUnlockedFeatures,
  isDebriefUnlocked,
  overrideExperimentArm,
  resetBreatherStreak,
  resolveExperimentFeatures,
  revealCardAt,
  revealNextFocusCard,
  shouldShowPositiveMicroBreather,
  skipAll,
  startTearing,
  updateTearProgress,
  type BookmarkedGoal,
  type CatalogAttribution,
  type CatalogIndex,
  type ColumnarCatalogV1,
  type CommittedState,
  type CraftRecipeId,
  type DreamRosterFormat,
  type DreamRosterSlotKey,
  type EntryContext,
  type ExperimentArms,
  type ExperimentLayerId,
  type FoliosPayloadV1,
  type MicroFolio,
  type PackFsmContext,
  type PersonalImprintTag,
  type PlayerCard,
  type ResolvedExperimentFeatures,
  type ScoutingBlitzAnswerInput,
  type ScoutingBlitzReward,
  type ScoutingBlitzSession,
  type SessionEndTrigger,
  type SurveyPayload,
  type SynergyBond,
  type TearMethod,
  type UltDraftSession,
} from "@ow-pro-cards/core";
import {
  bucketLevel,
  bucketSavePacks,
  createInitialState,
} from "@ow-pro-cards/core/initial-state";
import { EffectController, LazyAudioFacade } from "./audio-facade.js";
import type { SafeAudioEngine } from "./audio-core.js";
import {
  RARITY_META,
  formatHeroName,
  formatImprintLabel,
  formatSeasonLabel,
  formatSubRole,
  formatTeamName,
  getPackName,
} from "./format.js";
import {
  detectInitialLocale,
  i18n,
  initI18n,
  type CatalogI18nV1,
  type FoliosI18nV1,
  type Locale,
} from "./i18n/index.svelte.js";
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

export interface ActiveSlowRollState {
  cardIndex: number;
  mode: "savor_3stage" | "fast_2stage";
  stage: 1 | 2 | 3;
  isOverload: boolean;
  overloadCracked: boolean;
}

export interface CdrPulseNotice {
  id: number;
  label: string;
  appliedMs: number;
  gainedStacks: number;
}

export interface SessionDiversityStats {
  eras: Set<string>;
  regions: Set<string>;
  heroes: Set<string>;
  uniqueCards: Set<string>;
}

interface PendingBatchTelemetryMeta {
  batchId: string;
  effectiveMode: "savor" | "fast";
  tearMethod: TearMethod;
  tearMs: number;
  anticipationMs: number;
  interPullMs: number | null;
  decisionInterPullMs: number | null;
  emitted: boolean;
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

  // Lazy-loaded Micro-Folios dataset (/data/folios-v1.json, keeps catalog-v1.json frozen)
  folios = $state<MicroFolio[]>([]);
  foliosLoaded = $state(false);
  foliosLoading = $state(false);

  // State & 6-state FSM
  committed = $state<CommittedState>(createInitialState());
  fsm = $state<PackFsmContext>(createInitialFsmContext(createInitialState()));

  // Navigation & entry context
  entry = $state<EntryContext>({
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
  sessionBlitzRounds = $state(0);

  // Visual choreography & anticipation state (M01-M16)
  inPreRevealSilence = $state(false);
  activeSilenceMs = $state(0);
  activeAnticipationMs = $state(0);
  tearReboundTick = $state(0);
  sealFlashTick = $state(0);
  revealCursorPos = $state(0);
  activeSlowRoll = $state<ActiveSlowRollState | null>(null);
  overloadCardIndex = $state<number | null>(null);
  completedFolioOnClimax = $state<MicroFolio | null>(null);
  lastSupplyPickPackId = $state<string | null>(null);
  lastCdrNotice = $state<CdrPulseNotice | null>(null);
  lastRosterCascadeTick = $state(0);
  lastRosterReactionCount = $state(0);
  goldenShowcaseActive = $state(false);
  sessionPeakCard = $state<PlayerCard | null>(null);
  sessionDiversityCounts = $state({ eras: 0, regions: 0, heroes: 0, uniqueCards: 0 });
  debriefUnlockBannerVisible = $state(false);
  debriefManuallyUnlocked = $state(false);

  // Binder deep-filter shortcut
  binderSynergyFilter = $state<string | null>(null);

  // Infrastructure & feedback
  storageStatus = $state<StorageStatus>({
    memoryOnly: false,
    warningCode: null,
    warningMessage: null,
  });
  storageWarningDismissed = $state(false);
  toasts = $state<ToastItem[]>([]);
  telemetryRev = $state(0);

  // Immutable base catalog & folios + per-locale sidecar caches (zero save mutation on locale switch)
  private baseCatalogData: {
    cards: PlayerCard[];
    synergies: SynergyBond[];
    license?: string;
    attribution?: CatalogAttribution;
  } | null = null;
  private baseCatalogIndex: CatalogIndex | null = null;
  private catalogI18nCache = new Map<"en" | "es", CatalogI18nV1>();
  private baseFolios: MicroFolio[] = [];
  private foliosI18nCache = new Map<"en" | "es", FoliosI18nV1>();
  private localeSyncSeq = 0;
  private unsubLocaleChange: (() => void) | null = null;

  // Single-item micro-survey prompt state (strictly SUMMARY-only for ur_excitement, F1/V-F2!)
  pendingSurveyPrompt = $state<SurveyPayload["prompt_id"] | null>(null);
  surveySubmittedIds = $state<Record<string, boolean>>({});

  readonly audio = new LazyAudioFacade();
  /** Strictly scoped to pack opening sequences; ALWAYS call reset(), never bare dispose() except destroy() (A-F4). */
  readonly packEffects = new EffectController();
  readonly storage: StorageAdapter;
  telemetry: TelemetryClient;

  // Lazy-loaded audio & secondary domain shard references (excluded from entry JS chunk!)
  private revealAudioPromise: Promise<typeof import("./audio-reveal.js")> | null = null;
  private revealAudioMod: typeof import("./audio-reveal.js") | null = null;
  private metaAudioPromise: Promise<typeof import("./audio-meta.js")> | null = null;
  private metaAudioMod: typeof import("./audio-meta.js") | null = null;
  private metaCorePromise: Promise<typeof import("./meta-core.js")> | null = null;
  private metaCoreMod: typeof import("./meta-core.js") | null = null;

  // Timing trackers for pure behavioral telemetry (F5)
  private lastPullCompletedAt: number | null = null;
  private readyForDecisionAt: number | null = null;
  private tearStartedAt = 0;
  private revealStartedAt = 0;
  private pendingTelemetryMeta: PendingBatchTelemetryMeta | null = null;
  private lastBatchMaxRarity: string | null = null;
  private lastBatchResetPity = false;
  private returningLocal = false;
  private initialized = false;
  private diversitySets: SessionDiversityStats = {
    eras: new Set(),
    regions: new Set(),
    heroes: new Set(),
    uniqueCards: new Set(),
  };
  private boundPopstate: (() => void) | null = null;
  private boundPagehide: (() => void) | null = null;
  private boundVisibility: (() => void) | null = null;

  constructor() {
    this.storage = new StorageAdapter((status) => {
      this.storageStatus = status;
    });
    this.unsubLocaleChange = i18n.onLocaleChange((loc) =>
      this.syncDataSidecarsForLocale(loc),
    );
    this.telemetry = new TelemetryClient({
      getContext: () =>
        detectTelemetryContext({
          audioOn:
            !this.committed.preferences.audioMuted &&
            this.committed.preferences.audioVolume > 0,
          fastMode: this.committed.preferences.fastMode,
          returningLocal: this.returningLocal,
          locale: i18n.locale,
        }),
      onChange: () => {
        this.telemetryRev += 1;
      },
    });
  }

  get isFatigueSofteningActive(): boolean {
    return this.audio.isFatigueSofteningActive;
  }

  get showPositiveBreather(): boolean {
    return shouldShowPositiveMicroBreather(this.fsm);
  }

  async loadRevealAudio(): Promise<typeof import("./audio-reveal.js") | null> {
    if (this.revealAudioMod) return this.revealAudioMod;
    try {
      this.revealAudioPromise ??= import("./audio-reveal.js");
      this.revealAudioMod = await this.revealAudioPromise;
      return this.revealAudioMod;
    } catch {
      return null;
    }
  }

  async loadMetaAudio(): Promise<typeof import("./audio-meta.js") | null> {
    if (this.metaAudioMod) return this.metaAudioMod;
    try {
      this.metaAudioPromise ??= import("./audio-meta.js");
      this.metaAudioMod = await this.metaAudioPromise;
      return this.metaAudioMod;
    } catch {
      return null;
    }
  }

  private withRevealAudio(
    fn: (m: typeof import("./audio-reveal.js"), eng: SafeAudioEngine) => void,
  ): void {
    void Promise.all([this.loadRevealAudio(), this.audio.ensureEngine()]).then(
      ([m, eng]) => {
        if (m && eng) fn(m, eng);
      },
    );
  }

  private withMetaAudio(
    fn: (m: typeof import("./audio-meta.js"), eng: SafeAudioEngine) => void,
  ): void {
    void Promise.all([this.loadMetaAudio(), this.audio.ensureEngine()]).then(
      ([m, eng]) => {
        if (m && eng) fn(m, eng);
      },
    );
  }

  async loadMetaCore(): Promise<typeof import("./meta-core.js")> {
    if (this.metaCoreMod) return this.metaCoreMod;
    this.metaCorePromise ??= import("./meta-core.js");
    this.metaCoreMod = await this.metaCorePromise;
    return this.metaCoreMod;
  }

  private async fetchSidecar<T extends { schemaVersion: 1 }>(
    kind: "catalog" | "folios",
    locale: "en" | "es",
    cache: Map<"en" | "es", T>,
    field: "cards" | "folios",
  ): Promise<T | null> {
    const hit = cache.get(locale);
    if (hit) return hit;
    try {
      const res = await fetch(`/data/${kind}-i18n-${locale}-v1.json`, { credentials: "omit" });
      if (!res.ok) return null;
      const data = (await res.json()) as T & Record<string, unknown>;
      if (data?.schemaVersion === 1 && data[field] && typeof data[field] === "object") {
        cache.set(locale, data);
        return data;
      }
    } catch {
      // Fall back silently to base dataset
    }
    return null;
  }

  /** Pure non-mutating overlay: never touches committed save/collection/pity/pendingRevealBatch. */
  private applyCatalogOverlay(locale: Locale): void {
    const base = this.baseCatalogData;
    if (!base || !this.baseCatalogIndex) return;
    const sidecar = locale === "zh" ? null : this.catalogI18nCache.get(locale);
    this.catalog = !sidecar
      ? this.baseCatalogIndex
      : buildCatalogIndex(
          base.cards.map((c) => {
            const ov = sidecar.cards[c.id];
            return ov
              ? {
                  ...c,
                  ...(ov.honors !== undefined && { honors: ov.honors }),
                  ...(ov.scoutNote !== undefined && { scoutNote: ov.scoutNote }),
                }
              : c;
          }),
          base.synergies.map((b) => {
            const ov = sidecar.synergies[b.id];
            return ov ? { ...b, name: ov.name, description: ov.description } : b;
          }),
          { license: base.license, attribution: base.attribution },
        );

    const byId = this.catalog.cardById;
    if (this.activeModal?.kind === "card") {
      const c = byId.get(this.activeModal.card.id);
      if (c) this.activeModal = { kind: "card", card: c };
    }
    if (this.sessionPeakCard) {
      this.sessionPeakCard = byId.get(this.sessionPeakCard.id) ?? this.sessionPeakCard;
    }
    if (this.ultDraft) {
      this.ultDraft = {
        ...this.ultDraft,
        choices: this.ultDraft.choices.map((c) => byId.get(c.id) ?? c) as [
          PlayerCard,
          PlayerCard,
          PlayerCard,
        ],
      };
    }
    if (this.fsm.batch) {
      this.fsm = {
        ...this.fsm,
        batch: {
          ...this.fsm.batch,
          cards: this.fsm.batch.cards.map((rec) => {
            const c = byId.get(rec.cardId);
            return c ? { ...rec, card: c } : rec;
          }),
        },
      };
    }
  }

  private applyFoliosOverlay(locale: Locale): void {
    if (!this.baseFolios.length) return;
    const sidecar = locale === "zh" ? null : this.foliosI18nCache.get(locale);
    this.folios = !sidecar
      ? this.baseFolios
      : this.baseFolios.map((f) => {
          const ov = sidecar.folios[f.id];
          return ov ? { ...f, ...ov } : f;
        });
    if (this.completedFolioOnClimax) {
      this.completedFolioOnClimax =
        this.folios.find((f) => f.id === this.completedFolioOnClimax!.id) ??
        this.completedFolioOnClimax;
    }
  }

  private async syncDataSidecarsForLocale(locale: Locale): Promise<void> {
    const seq = ++this.localeSyncSeq;
    if (locale !== "zh") {
      await Promise.all([
        this.baseCatalogData &&
          this.fetchSidecar("catalog", locale, this.catalogI18nCache, "cards"),
        this.foliosLoaded &&
          this.fetchSidecar("folios", locale, this.foliosI18nCache, "folios"),
      ]);
    }
    if (seq !== this.localeSyncSeq) return;
    this.applyCatalogOverlay(locale);
    this.applyFoliosOverlay(locale);
  }

  /** Switch active UI & data locale seamlessly without mutating save state. */
  async setLocale(locale: Locale): Promise<void> {
    await i18n.setLocale(locale);
  }

  async ensureFoliosLoaded(): Promise<void> {
    if (this.foliosLoaded || this.foliosLoading) return;
    this.foliosLoading = true;
    try {
      const loc = i18n.locale;
      const [res] = await Promise.all([
        fetch("/data/folios-v1.json?v=2", { credentials: "omit" }),
        loc !== "zh" && this.fetchSidecar("folios", loc, this.foliosI18nCache, "folios"),
      ]);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = (await res.json()) as FoliosPayloadV1;
      if (Array.isArray(payload.folios)) {
        this.baseFolios = payload.folios;
        this.applyFoliosOverlay(i18n.locale);
      }
      this.foliosLoaded = true;
    } catch {
      // Non-fatal: fallback gracefully without blocking core flow
    } finally {
      this.foliosLoading = false;
    }
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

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

    const initialLocale = detectInitialLocale();

    // Load UI locale chunk, frozen columnar catalog JSON, and optional locale sidecar in parallel!
    try {
      const [, res] = await Promise.all([
        initI18n(),
        fetch("/data/catalog-v1.json?v=2", { credentials: "omit" }),
        initialLocale !== "zh" &&
          this.fetchSidecar("catalog", initialLocale, this.catalogI18nCache, "cards"),
      ]);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const wire = (await res.json()) as ColumnarCatalogV1;
      const decoded = decodeColumnarCatalog(wire);
      this.baseCatalogData = {
        cards: decoded.cards,
        synergies: decoded.synergies,
        license: decoded.license,
        attribution: decoded.attribution,
      };
      this.baseCatalogIndex = buildCatalogIndex(decoded.cards, decoded.synergies, {
        license: decoded.license,
        attribution: decoded.attribution,
      });
      if (i18n.locale !== "zh" && !this.catalogI18nCache.has(i18n.locale)) {
        await this.fetchSidecar("catalog", i18n.locale, this.catalogI18nCache, "cards");
      }
      this.applyCatalogOverlay(i18n.locale);
    } catch (err) {
      await initI18n().catch(() => undefined);
      this.loadError =
        err instanceof Error
          ? i18n.ready
            ? i18n.m.app.loadErrorDetail(err.message)
            : `${i18n.boot.loadErrorFallback} (${err.message})`
          : i18n.ready
            ? i18n.m.app.loadErrorFallback
            : i18n.boot.loadErrorFallback;
      this.loading = false;
      return;
    }

    // Hydrate & Valibot-sanitize local game save (lazy-loads Valibot save sanitizer ONLY for returning users!)
    const rawSave = this.storage.readRaw();
    let hydrated = createInitialState();
    if (rawSave && this.catalog) {
      const mc = await this.loadMetaCore();
      const sanitized = mc.sanitizeSave(rawSave, this.catalog);
      if (sanitized.ok) {
        hydrated = sanitized.state;
        this.returningLocal = hydrated.totalPacksOpened > 0;
      }
    }

    // Accrue dual-layer Supply Station (15m active tickets + 45m/90m Rested Harvest)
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
    this.syncAudioPreferences();
    this.syncReducedMotionDom();

    // Pure in-memory TelemetryClient (zero audioVolume transmission!)
    this.telemetry = new TelemetryClient({
      initialDryRun: this.entry.telemetryDryRun,
      initialLabOverride: hydrated.labOverride || this.entry.labOverride,
      initialEnabled: hydrated.preferences.telemetryEnabled,
      getContext: () =>
        detectTelemetryContext({
          audioOn:
            !this.committed.preferences.audioMuted &&
            this.committed.preferences.audioVolume > 0,
          fastMode: this.committed.preferences.fastMode,
          returningLocal: this.returningLocal,
          locale: i18n.locale,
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

    this.readyForDecisionAt = Date.now();

    if (this.route === "/binder" || this.route === "/binder/roster" || this.route === "/supply") {
      void this.ensureFoliosLoaded();
      void this.loadMetaAudio();
    }

    if (typeof window !== "undefined") {
      this.boundPopstate = () => {
        const nextRoute = normalizeRoute(window.location.pathname);
        if (this.fsm.isNavLocked) {
          window.history.pushState(null, "", this.route);
          return;
        }
        this.leavePackStageIfNeeded();
        this.route = nextRoute;
        if (nextRoute === "/binder" || nextRoute === "/binder/roster" || nextRoute === "/supply") {
          void this.ensureFoliosLoaded();
          void this.loadMetaAudio();
        }
      };
      window.addEventListener("popstate", this.boundPopstate);

      const handleUnload = (reason: "hidden" | "unload") => {
        this.flushPendingPackTelemetry(false);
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
    this.unsubLocaleChange?.();
    this.unsubLocaleChange = null;
    this.packEffects.dispose();
    this.audio.disposeEngine();
    this.telemetry.stop();
    this.storage.flush();
    if (typeof window !== "undefined") {
      if (this.boundPopstate) window.removeEventListener("popstate", this.boundPopstate);
      if (this.boundPagehide) window.removeEventListener("pagehide", this.boundPagehide);
      if (this.boundVisibility)
        document.removeEventListener("visibilitychange", this.boundVisibility);
    }
  }

  private localizeCoreError(err: unknown, fallback: string): string {
    if (!(err instanceof Error)) return fallback;
    const msg = err.message;
    const e = i18n.m.store.errors;
    const need = msg.match(/need\s+(\d+)/i);
    if (msg.includes("Insufficient dust")) return e.insufficientDust(need ? +need[1]! : undefined);
    if (msg.includes("Insufficient prisms")) return e.insufficientPrisms(need ? +need[1]! : undefined);
    const lv = msg.match(/requires\s+Lv\.(\d+)/i);
    if (lv) return e.requiresLevel(+lv[1]!);
    if (msg.includes("All SSR")) return e.allSsrOwned;
    if (msg.includes("already owned")) return e.urAlreadyOwned;
    if (msg.includes("Lv.2")) return e.supplyLockedLv2;
    if (msg.includes("supply stack")) return e.noSupplyStacks;
    if (msg.includes("round is full")) return e.supplyRoundFull;
    if (msg.includes("free picks")) return e.supplyFinishFreePicks;
    if (msg.includes("already picked") || msg.includes("already claimed")) return e.supplySlotAlreadyClaimed;
    if (msg.includes("Rested Harvest")) return e.noRestedVouchers;
    if (msg.includes("theme pack")) return e.noThemeVouchers;
    if (msg.includes("incomplete")) return e.folioIncomplete;
    return fallback;
  }

  private syncAudioPreferences(): void {
    const p = this.committed.preferences;
    this.audio.setMuted(p.audioMuted);
    this.audio.setVolume(p.audioVolume);
    this.audio.setSmartSuspenseProtect(p.smartSuspenseProtect);
    this.audio.setReducedMotion(this.isReducedMotion());
  }

  private syncReducedMotionDom(): void {
    if (typeof document === "undefined") return;
    if (this.committed.preferences.reducedMotionOverride === true) {
      document.documentElement.dataset.reducedMotion = "true";
    } else {
      delete document.documentElement.dataset.reducedMotion;
    }
  }

  // =========================================================================
  // Navigation
  // =========================================================================

  navigate(target: AppRoute): void {
    if (this.fsm.isNavLocked) {
      this.pushToast("nav-locked", i18n.m.store.navLocked, "warn");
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
      void this.ensureFoliosLoaded();
      void this.loadMetaAudio();
    } else if (target === "/binder" || target === "/binder/roster") {
      void this.ensureFoliosLoaded();
      void this.loadMetaAudio();
      this.fsm = resetBreatherStreak(this.fsm);
    }
  }

  private leavePackStageIfNeeded(): void {
    // A-F4: Always reset() packEffects instead of bare dispose()!
    this.packEffects.reset();
    this.inPreRevealSilence = false;
    this.revealCursorPos = 0;
    this.activeSlowRoll = null;
    this.overloadCardIndex = null;
    this.completedFolioOnClimax = null;
    if (
      this.fsm.state === "REVEALING" ||
      this.fsm.state === "CLIMAX_HOLD" ||
      this.fsm.state === "SUMMARY"
    ) {
      this.flushPendingPackTelemetry(this.fsm.state === "REVEALING");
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
    } else if (modal?.kind === "card") {
      this.markLoreRead(modal.card.id);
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
  // Pack Stage: Selection, Physical Tear (M01-M05), Anticipation (M07),
  // Reveal (M06/M08-M11), Climax Hold (M12-M13) & Summary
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
    this.goldenShowcaseActive = false;
    this.committed = { ...this.committed, selectedPackId: packId };
    this.audio.playUiTick();
    this.storage.saveDebounced(this.committed);
  }

  beginTearDrag(batchPacks = 1): void {
    if (
      this.fsm.state !== "IDLE" &&
      this.fsm.state !== "SUMMARY" &&
      this.fsm.state !== "CLIMAX_HOLD"
    ) {
      return;
    }
    const packId = this.committed.selectedPackId;
    const stock = this.committed.inventory[packId] ?? 0;
    const safeBatch = Math.min(Math.max(1, batchPacks), Math.min(10, stock));
    if (safeBatch < 1) {
      this.pushToast("no-packs", i18n.m.store.noPacksStock, "warn");
      return;
    }
    this.audio.unlock();
    void this.loadRevealAudio();
    this.goldenShowcaseActive = false;
    this.packEffects.reset();
    this.tearStartedAt = Date.now();
    this.fsm = startTearing(this.fsm, packId, safeBatch);
    this.audio.playFoilTouch(this.packEffects);
  }

  updateTear(progress: number, velocityPxPerMs = 0.25): void {
    if (this.fsm.state !== "TEARING") return;
    this.fsm = updateTearProgress(this.fsm, progress);
    this.audio.playTearFriction(progress, velocityPxPerMs, this.packEffects);
  }

  /** Unified gesture release handler using Direction 1/2 locked thresholds (<6% tap, 6-14.9% silent, 15-29.9% rebound, >=30% or flick commit). */
  releaseTear(progress: number, velocityPxPerMs = 0): void {
    if (this.fsm.state !== "TEARING") return;
    const outcome = evaluateTearRelease(progress, velocityPxPerMs);
    if (outcome === "tap") {
      this.commitTear("tap", 1);
    } else if (outcome === "commit") {
      this.commitTear("drag", 1);
    } else if (outcome === "rebound") {
      this.audio.playTearRebound(progress, this.packEffects);
      this.tearReboundTick += 1;
      this.abortTear();
    } else {
      this.audio.stopTearTension();
      this.abortTear();
    }
  }

  abortTear(): void {
    this.audio.stopTearTension();
    if (this.fsm.state !== "TEARING") return;
    this.fsm = cancelTear(this.fsm);
  }

  /** Commit tear (drag >=30%/flick, tap <6%, Space/Enter key, or quick multi-open). */
  commitTear(method: TearMethod, batchOverride?: number): void {
    if (!this.catalog) return;

    this.audio.unlock();
    void this.loadRevealAudio();
    this.goldenShowcaseActive = false;

    if (
      this.fsm.state === "IDLE" ||
      this.fsm.state === "SUMMARY" ||
      this.fsm.state === "CLIMAX_HOLD"
    ) {
      if (this.fsm.state === "CLIMAX_HOLD") {
        this.flushPendingPackTelemetry(false);
      }
      const packId = this.committed.selectedPackId;
      const stock = this.committed.inventory[packId] ?? 0;
      const requested = batchOverride ?? 1;
      const safeBatch = Math.min(Math.max(1, requested), Math.min(10, stock));
      if (safeBatch < 1) {
        this.pushToast("no-packs", i18n.m.store.noPacksEmpty, "warn");
        return;
      }
      this.packEffects.reset();
      this.tearStartedAt = Date.now();
      this.fsm = startTearing(this.fsm, packId, safeBatch);
    }

    if (this.fsm.state !== "TEARING") return;

    const now = Date.now();
    const tearMs = Math.max(0, now - this.tearStartedAt);
    const prevSsrPity = this.committed.pity.ssrPity;

    // 1. Atomic RNG commit & IMMEDIATE synchronous localStorage save (crash-safe!)
    const { nextCtx, nextCommitted, batch } = commitTearAndOpen(
      this.fsm,
      this.committed,
      this.catalog,
    );
    this.fsm = nextCtx;
    this.committed = nextCommitted;
    this.storage.saveImmediate(nextCommitted);
    this.sealFlashTick += 1;

    // 2. Physical tear snap / quick tear audio (M04 / M05)
    if (method === "drag") {
      this.audio.playTearSnap(this.packEffects);
    } else {
      this.audio.playQuickTear(this.packEffects);
    }

    // 3. Fatigue tracking & session diversity / Golden Closure peak tracking
    this.audio.recordPackOpenForFatigue(batch.batchPacks, now);
    this.updateSessionPeakAndDiversity(batch.cards);

    // 4. Record exact per-card usedProbabilities for Binomial Z-score (F5)
    this.telemetry.recordDrawSamples(
      batch.cards.map((c) => {
        const u = c.usedProbabilities;
        return {
          pSrPlus: u.SR + u.SSR + u.UR,
          pSsrPlus: u.SSR + u.UR,
          pUr: u.UR,
          observedRarity: c.card.rarity,
        };
      }),
    );

    // 5. Pure decision interval & inter-pull tracking (emitted on SUMMARY, F5)
    const interPullMs =
      this.lastPullCompletedAt !== null ? Math.max(0, now - this.lastPullCompletedAt) : null;
    const decisionInterPullMs =
      this.readyForDecisionAt !== null
        ? Math.max(0, this.tearStartedAt - this.readyForDecisionAt)
        : null;
    this.lastPullCompletedAt = now;
    this.lastBatchMaxRarity = batch.maxRarity;
    this.lastBatchResetPity = nextCommitted.pity.ssrPity < prevSsrPity;

    const effectiveMode: "savor" | "fast" = this.committed.preferences.fastMode
      ? "fast"
      : "savor";

    // 6. Scan ALL highlightIndices for highest-rarity honest 18% overload card (F6 / A-F3)
    const reducedMotion = this.isReducedMotion();
    this.overloadCardIndex = null;
    if (!reducedMotion) {
      let bestOverloadIdx: number | null = null;
      let bestRarityOrd = -1;
      for (const idx of batch.highlightIndices) {
        const rec = batch.cards[idx];
        if (rec && rec.overloadReversal) {
          const ord = RARITY_ORDER[rec.card.rarity];
          if (ord > bestRarityOrd) {
            bestRarityOrd = ord;
            bestOverloadIdx = idx;
          }
        }
      }
      this.overloadCardIndex = bestOverloadIdx;
    }

    // 7. Compute physical pack tear & anticipation cadence (M06 all-dup matte collapse vs physical tear)
    const meta = RARITY_META[batch.maxRarity];
    const hasHighNew = batch.cards.some(
      (c) => c.card.rarity === "UR" || (c.card.rarity === "SSR" && c.isNew),
    );
    const physicalTearFloorMs: Record<PlayerCard["rarity"], number> = {
      N: 920,
      R: 1050,
      SR: 1220,
      SSR: 1480,
      UR: 1780,
    };
    let anticipationMs = Math.max(meta.anticipationMs, physicalTearFloorMs[batch.maxRarity]);
    let silenceMs = meta.silenceMs;

    if (batch.isAllDuplicateLowRarity) {
      // M06 / V-F3: fast matte collapse straight to archival ledger (zero celebratory pulse)
      anticipationMs = 220;
      silenceMs = 0;
    } else if (reducedMotion) {
      anticipationMs = 260;
      silenceMs = 0;
    } else if (effectiveMode === "fast") {
      if (this.committed.preferences.smartSuspenseProtect && hasHighNew) {
        anticipationMs = batch.maxRarity === "UR" ? 1080 : 840;
        silenceMs = batch.maxRarity === "UR" ? 110 : 80;
      } else {
        anticipationMs = 420;
        silenceMs = 0;
      }
    }

    this.activeAnticipationMs = anticipationMs;
    this.activeSilenceMs = silenceMs;
    this.revealCursorPos = 0;
    this.activeSlowRoll = null;
    this.completedFolioOnClimax = null;

    this.pendingTelemetryMeta = {
      batchId: batch.batchId,
      effectiveMode,
      tearMethod: effectiveMode === "fast" ? "fast" : method,
      tearMs,
      anticipationMs,
      interPullMs,
      decisionInterPullMs,
      emitted: false,
    };

    if (!batch.isAllDuplicateLowRarity) {
      const tierHint =
        batch.maxRarity === "UR"
          ? "ur"
          : batch.maxRarity === "SSR"
            ? "ssr"
            : batch.maxRarity === "SR"
              ? "sr"
              : "low";
      this.audio.playAnticipationRiser(
        tierHint,
        anticipationMs,
        silenceMs,
        this.packEffects,
      );
    }

    // Schedule pre-reveal silence dip (M07)
    if (silenceMs > 0 && anticipationMs > silenceMs) {
      this.packEffects.schedule(() => {
        this.inPreRevealSilence = true;
      }, anticipationMs - silenceMs);
    }

    // Transition ANTICIPATING -> REVEALING (or straight to SUMMARY for M06 all-dup N/R)
    // CRITICAL F2 / A-F1: ZERO playRevealChord(batch.maxRarity) here! Audio fires strictly per card flip!
    this.packEffects.schedule(() => {
      this.inPreRevealSilence = false;
      if (this.fsm.state !== "ANTICIPATING" || !this.fsm.batch) return;
      this.revealStartedAt = Date.now();
      this.fsm = enterRevealing(this.fsm);

      const activeBatch = this.fsm.batch;
      if (activeBatch && activeBatch.isAllDuplicateLowRarity) {
        // M06: Silent matte archival ledger collapse (never sets skipped=true)
        this.audio.playDuplicateLedger("batch", this.packEffects);
        for (const idx of activeBatch.highlightIndices) {
          if (this.fsm.state === "REVEALING") {
            this.fsm = revealCardAt(this.fsm, this.committed, idx);
          }
        }
        if (this.fsm.state === "SUMMARY") {
          this.onEnterSummary(false);
        }
        return;
      }

      // Auto-flip N/R cards after short savor rhythm (or instant in fast mode)
      this.scheduleAutoFlipIfApplicable();
    }, anticipationMs);
  }

  private updateSessionPeakAndDiversity(
    cards: readonly { card: PlayerCard; isNew: boolean }[],
  ): void {
    for (const rec of cards) {
      const c = rec.card;
      this.diversitySets.eras.add(c.era);
      this.diversitySets.regions.add(c.region);
      this.diversitySets.uniqueCards.add(c.id);
      for (const h of c.signatureHeroes) {
        this.diversitySets.heroes.add(h);
      }

      const cur = this.sessionPeakCard;
      if (
        !cur ||
        RARITY_ORDER[c.rarity] > RARITY_ORDER[cur.rarity] ||
        (RARITY_ORDER[c.rarity] === RARITY_ORDER[cur.rarity] && c.ovr > cur.ovr)
      ) {
        this.sessionPeakCard = c;
      }
    }
    this.sessionDiversityCounts = {
      eras: this.diversitySets.eras.size,
      regions: this.diversitySets.regions.size,
      heroes: this.diversitySets.heroes.size,
      uniqueCards: this.diversitySets.uniqueCards.size,
    };
  }

  /** M08: Hover / long-press / focus shimmer audio (delegated to lazy audio-reveal shard). */
  triggerCardBackShimmer(cardKey: string, rarity: PlayerCard["rarity"]): void {
    this.withRevealAudio((m, eng) => {
      if (this.fsm.state === "REVEALING") {
        m.playHoverShimmer(eng, cardKey, rarity, this.packEffects);
      }
    });
  }

  private scheduleAutoFlipIfApplicable(): void {
    // One-card-at-a-time Spotlight pacing: never auto-rush past cards the user hasn't inspected yet.
    // User taps the card back, "下一张", or Space to flip each card deliberately at their own rhythm.
    if (this.fsm.state !== "REVEALING" || !this.fsm.batch || this.activeSlowRoll) return;
  }

  /** Cancel an in-flight slow-roll/overload animation immediately and finalize that card (0ms skip). */
  completeActiveSlowRollImmediately(): void {
    const sr = this.activeSlowRoll;
    if (!sr || this.fsm.state !== "REVEALING" || !this.fsm.batch) return;
    const rec = this.fsm.batch.cards[sr.cardIndex];
    this.packEffects.reset();
    this.activeSlowRoll = null;
    if (rec) {
      this.audio.playSignatureChord(rec.card.rarity, rec.isNew, undefined, this.packEffects, true);
      this.finalizeRevealedCard(sr.cardIndex, true);
    }
  }

  flipFocusCard(cardIndex: number, manual = true): void {
    if (this.fsm.state !== "REVEALING" || !this.fsm.batch) return;

    // If a slow-roll is currently playing on this card, tapping again finishes it immediately (0ms skip)
    if (this.activeSlowRoll) {
      this.completeActiveSlowRollImmediately();
      return;
    }

    const rec = this.fsm.batch.cards[cardIndex];
    if (!rec || this.fsm.revealedMask[cardIndex]) return;

    const reducedMotion = this.isReducedMotion();
    const fast = this.committed.preferences.fastMode;
    const isHighRarity = rec.card.rarity === "SSR" || rec.card.rarity === "UR";
    const isOverload =
      isHighRarity &&
      this.overloadCardIndex === cardIndex &&
      rec.overloadReversal &&
      !reducedMotion;

    const shouldSlowRoll =
      isHighRarity &&
      this.committed.preferences.slowRollEnabled &&
      !reducedMotion &&
      (!fast || (this.committed.preferences.smartSuspenseProtect && rec.isNew));

    if (isOverload) {
      // M11: Honest 18% Overload Reversal (never triggers on hard-pity P=1 cards!)
      const mode: "savor_3stage" | "fast_2stage" = fast ? "fast_2stage" : "savor_3stage";
      this.activeSlowRoll = {
        cardIndex,
        mode,
        stage: 1,
        isOverload: true,
        overloadCracked: false,
      };
      this.withRevealAudio((m, eng) =>
        m.playOverloadReversal(
          eng,
          rec.card.rarity as "SSR" | "UR",
          rec.isNew,
          this.packEffects,
        ),
      );
      this.packEffects.schedule(() => {
        if (this.activeSlowRoll?.cardIndex === cardIndex) {
          this.activeSlowRoll = {
            ...this.activeSlowRoll,
            stage: 2,
            overloadCracked: true,
          };
        }
      }, 350);
      this.packEffects.schedule(() => {
        if (this.activeSlowRoll?.cardIndex === cardIndex) {
          this.activeSlowRoll = null;
          this.finalizeRevealedCard(cardIndex, manual);
        }
      }, 640);
      return;
    }

    if (shouldSlowRoll) {
      // M10: 800ms 3-stage savor slow-roll OR 480ms 2-stage fast-protected NEW SSR/UR slow-roll
      const mode: "savor_3stage" | "fast_2stage" = fast ? "fast_2stage" : "savor_3stage";
      this.activeSlowRoll = {
        cardIndex,
        mode,
        stage: 1,
        isOverload: false,
        overloadCracked: false,
      };
      this.withRevealAudio((m, eng) =>
        m.playSlowRoll(
          eng,
          rec.card.rarity as "SSR" | "UR",
          rec.isNew,
          mode,
          this.packEffects,
        ),
      );
      if (mode === "fast_2stage") {
        this.packEffects.schedule(() => {
          if (this.activeSlowRoll?.cardIndex === cardIndex) {
            this.activeSlowRoll = { ...this.activeSlowRoll, stage: 3 };
          }
        }, 240);
        this.packEffects.schedule(() => {
          if (this.activeSlowRoll?.cardIndex === cardIndex) {
            this.activeSlowRoll = null;
            this.finalizeRevealedCard(cardIndex, manual);
          }
        }, 480);
      } else {
        this.packEffects.schedule(() => {
          if (this.activeSlowRoll?.cardIndex === cardIndex) {
            this.activeSlowRoll = { ...this.activeSlowRoll, stage: 2 };
          }
        }, 280);
        this.packEffects.schedule(() => {
          if (this.activeSlowRoll?.cardIndex === cardIndex) {
            this.activeSlowRoll = { ...this.activeSlowRoll, stage: 3 };
          }
        }, 560);
        this.packEffects.schedule(() => {
          if (this.activeSlowRoll?.cardIndex === cardIndex) {
            this.activeSlowRoll = null;
            this.finalizeRevealedCard(cardIndex, manual);
          }
        }, 800);
      }
      return;
    }

    // M09: Standard card flip (duplicate N/R routes cleanly to M06 pitchless ledger)
    this.audio.playCardFlip(rec.card.rarity, rec.isNew, this.packEffects);
    this.finalizeRevealedCard(cardIndex, manual);
  }

  private finalizeRevealedCard(cardIndex: number, manual: boolean): void {
    if (this.fsm.state !== "REVEALING" || !this.fsm.batch) return;
    const prevUlt = this.fsm.presented.ultCharge;
    const rec = this.fsm.batch.cards[cardIndex];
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

    // Check if Ult Charge just crossed 100% -> stagger Ult ready chime +320ms
    if (prevUlt < ULT_CHARGE_MAX && this.fsm.presented.ultCharge >= ULT_CHARGE_MAX) {
      this.withRevealAudio((m, eng) => m.playUltReady(eng, 0.32));
    }

    if (this.fsm.state === "REVEALING") {
      this.scheduleAutoFlipIfApplicable();
    } else if (this.fsm.state === "CLIMAX_HOLD") {
      // Check if this spotlight card completed an unsealed Micro-Folio
      if (rec && this.folios.length > 0) {
        const hit = this.folios.find(
          (f) =>
            f.cardIds.includes(rec.cardId) &&
            !this.committed.sealedFolioIds[f.id] &&
            f.cardIds.every((cid) => (this.committed.collection[cid] ?? 0) > 0),
        );
        this.completedFolioOnClimax = hit ?? null;
      }
    } else if (this.fsm.state === "SUMMARY") {
      this.onEnterSummary(false);
    }
  }

  /** Strictly sequential 1-by-1 reveal step: flip current sealed card, or advance to next sealed card back. */
  flipNextFocusCard(): void {
    if (this.fsm.state !== "REVEALING" || !this.fsm.batch) return;
    if (this.activeSlowRoll) {
      this.completeActiveSlowRollImmediately();
      return;
    }
    const highlights = this.fsm.batch.highlightIndices;
    if (highlights.length === 0) return;

    const safePos = Math.max(0, Math.min(this.revealCursorPos, highlights.length - 1));
    const currentIdx = highlights[safePos];
    if (currentIdx !== undefined && !this.fsm.revealedMask[currentIdx]) {
      this.flipFocusCard(currentIdx, true);
      return;
    }

    const nextPos = highlights.findIndex((idx) => !this.fsm.revealedMask[idx]);
    if (nextPos >= 0) {
      this.revealCursorPos = nextPos;
      this.audio.playUiTick();
      return;
    }

    this.fsm = revealNextFocusCard(this.fsm, this.committed);
    if (this.fsm.state === "SUMMARY") {
      this.onEnterSummary(false);
    }
  }

  /** Advance explicitly from CLIMAX_HOLD -> SUMMARY (F3 / S3). */
  advanceFromClimaxToSummary(): void {
    if (this.fsm.state !== "CLIMAX_HOLD") return;
    const climaxHoldMs =
      this.fsm.climaxEnteredAt !== null
        ? Math.max(0, Date.now() - this.fsm.climaxEnteredAt)
        : 0;
    this.fsm = enterSummaryFromClimax(this.fsm, this.committed);
    this.onEnterSummary(false, climaxHoldMs);
  }

  skipReveal(): void {
    if (
      this.fsm.state !== "ANTICIPATING" &&
      this.fsm.state !== "REVEALING" &&
      this.fsm.state !== "CLIMAX_HOLD"
    ) {
      return;
    }
    if (this.fsm.state === "CLIMAX_HOLD") {
      this.advanceFromClimaxToSummary();
      return;
    }
    const seen = this.fsm.presented.revealedCardIndices.length;
    this.packEffects.reset();
    this.inPreRevealSilence = false;
    this.revealCursorPos = 0;
    this.activeSlowRoll = null;
    this.audio.recordRapidSkipForFatigue();
    this.fsm = skipAll(this.fsm, this.committed);
    if (this.fsm.batch && this.fsm.batch.cardsDrawn >= 6) {
      this.audio.playBatchArchiveStack();
    }
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "reveal_interaction",
      action: "skip_all",
      cards_seen_before_skip: seen,
      batch_duration_ms: Math.max(0, Date.now() - this.revealStartedAt),
    });
    this.onEnterSummary(true);
  }

  private onEnterSummary(wasSkipped: boolean, climaxHoldMs?: number): void {
    this.readyForDecisionAt = Date.now();
    this.flushPendingPackTelemetry(wasSkipped, climaxHoldMs);
    this.announceBatchMilestones();

    const batch = this.fsm.batch;
    // F1 / V-F2: ur_excitement survey triggers ONLY here in SUMMARY (never during ANTICIPATING / CLIMAX_HOLD!)
    if (
      batch &&
      batch.maxRarity === "UR" &&
      !this.surveySubmittedIds["ur_excitement"]
    ) {
      this.pendingSurveyPrompt = "ur_excitement";
    }
  }

  private flushPendingPackTelemetry(wasSkipped: boolean, climaxHoldMs?: number): void {
    const meta = this.pendingTelemetryMeta;
    const batch = this.fsm.batch;
    if (!meta || meta.emitted || !batch) return;
    meta.emitted = true;

    const skippedFlag = wasSkipped || this.fsm.skipped;

    this.telemetry.recordPackObservation({
      packOrdinal: this.fsm.sessionPacksOpened,
      tearMethod: meta.tearMethod,
      fastMode: meta.effectiveMode === "fast",
      skipped: skippedFlag,
      batchPacks: batch.batchPacks,
      interPullMs: meta.interPullMs,
      decisionInterPullMs: meta.decisionInterPullMs,
      ssrPityBefore: batch.ssrPityBefore,
    });

    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "pack_open_complete",
      pack_id: batch.packId,
      pool_tier: batch.poolTier,
      batch_packs: batch.batchPacks,
      cards_drawn: batch.cardsDrawn,
      mode: meta.effectiveMode,
      tear_method: meta.tearMethod,
      tear_ms: meta.tearMs,
      anticipation_ms: meta.anticipationMs,
      inter_pull_ms: meta.interPullMs,
      decision_inter_pull_ms: meta.decisionInterPullMs,
      ...(climaxHoldMs !== undefined ? { climax_hold_ms: climaxHoldMs } : {}),
      all_dup_low: batch.isAllDuplicateLowRarity,
      max_rarity: batch.maxRarity,
      new_n: batch.newCount,
      dup_n: batch.dupCount,
      ssr_pity_before: batch.ssrPityBefore,
      ur_pity_before: batch.urPityBefore,
      skipped: skippedFlag,
      packs_remaining_after: this.getTotalPackCount(),
    });

    if (this.getTotalPackCount() === 0) {
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "zero_pack_reached",
        session_packs_so_far: this.fsm.sessionPacksOpened,
        dust_balance: this.committed.dust,
        ult_charge: this.committed.ultCharge,
        market_stacks: this.committed.supply.stacks,
        blitz_available: this.features.scoutingBlitzEnabled,
      });
    }

    if (
      !this.committed.debriefUnlockedNotified &&
      isDebriefUnlocked(
        this.committed.totalPacksOpened,
        this.committed.pity.firstSsrResetPack,
      )
    ) {
      this.debriefUnlockBannerVisible = true;
      this.committed = { ...this.committed, debriefUnlockedNotified: true };
      this.storage.saveImmediate(this.committed);
    }
  }

  finishSummary(): void {
    if (this.fsm.state !== "SUMMARY" && this.fsm.state !== "CLIMAX_HOLD") return;
    if (this.fsm.state === "CLIMAX_HOLD") {
      const holdMs =
        this.fsm.climaxEnteredAt !== null
          ? Math.max(0, Date.now() - this.fsm.climaxEnteredAt)
          : 0;
      this.flushPendingPackTelemetry(false, holdMs);
    }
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
    this.revealCursorPos = 0;
    this.completedFolioOnClimax = null;
    this.readyForDecisionAt = Date.now();
    this.storage.saveImmediate(nextCommitted);
  }

  openAgainFromSummary(): void {
    if ((this.fsm.state !== "SUMMARY" && this.fsm.state !== "CLIMAX_HOLD") || !this.fsm.batch) {
      return;
    }
    if (this.fsm.state === "CLIMAX_HOLD") {
      const holdMs =
        this.fsm.climaxEnteredAt !== null
          ? Math.max(0, Date.now() - this.fsm.climaxEnteredAt)
          : 0;
      this.flushPendingPackTelemetry(false, holdMs);
    }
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

  private announceBatchMilestones(): void {
    const batch = this.fsm.batch;
    if (!batch) return;
    if (batch.ssrMidpointRelayHit && batch.relayDustGranted > 0) {
      this.pushToast(
        "ssr-relay",
        i18n.m.store.ssrRelayToast(batch.relayDustGranted),
        "info",
      );
    }
    if (batch.unlockedTrophies.length > 0) {
      this.pushToast(
        "trophy",
        i18n.m.store.trophiesUnlockedToast(batch.unlockedTrophies.length),
        "success",
      );
    }
    if (batch.leveledUpTo > batch.leveledUpFrom) {
      this.pushToast(
        "level-up",
        i18n.m.store.levelUpToast(batch.leveledUpTo),
        "success",
      );
    }
  }

  // =========================================================================
  // Chapter 2/3 Reflection Cards (60 / 120 sessionPacksOpened, S8)
  // =========================================================================

  acknowledgeChapter(milestone: 60 | 120, enterGoldenShowcase = false): void {
    this.fsm = acknowledgeChapterMilestone(this.fsm, milestone);
    this.withRevealAudio((m, eng) => m.playChapterPageTurn(eng));
    if (enterGoldenShowcase) {
      if (this.fsm.state === "SUMMARY" || this.fsm.state === "CLIMAX_HOLD") {
        this.finishSummary();
      }
      this.goldenShowcaseActive = true;
    }
  }

  dismissPositiveBreather(): void {
    this.fsm = resetBreatherStreak(this.fsm);
  }

  // =========================================================================
  // Zero-Deadtime Micro-Loops: Persistent Ult Draft (F4) & 3-Tier Blitz (F7 / D3-A)
  // =========================================================================

  async startUltDraft(): Promise<void> {
    if (!this.catalog || !this.features.ultDraftEnabled) return;
    if (this.committed.ultCharge < ULT_CHARGE_MAX) return;
    if (this.fsm.isNavLocked) return;

    // Allow launching Q directly from CLIMAX_HOLD or SUMMARY as well as IDLE (V-F9)
    if (this.fsm.state === "CLIMAX_HOLD" || this.fsm.state === "SUMMARY") {
      this.finishSummary();
    }
    if (this.fsm.state !== "IDLE") return;

    void this.ensureFoliosLoaded();
    const mc = await this.loadMetaCore();
    const res = mc.openOrResumeUltDraft(this.committed, this.catalog);
    this.committed = res.nextCommitted;
    this.ultDraft = res.session;
    this.ultDraftStartedAt = Date.now();
    this.storage.saveImmediate(res.nextCommitted);
    this.withRevealAudio((m, eng) => m.playUltDraftOpen(eng));
  }

  /** Defer Ult Draft cleanly without destroying the persisted candidate pool (F4). */
  deferUltDraft(): void {
    this.ultDraft = null;
    this.withRevealAudio((m, eng) => m.playUltDraftDefer(eng));
  }

  async claimUltDraft(choiceIndex: 0 | 1 | 2): Promise<void> {
    if (!this.catalog || !this.ultDraft) return;
    const durationMs = Math.max(0, Date.now() - this.ultDraftStartedAt);
    const mc = await this.loadMetaCore();
    const res = mc.claimUltDraftChoice(
      this.committed,
      this.ultDraft,
      choiceIndex,
      this.catalog,
    );
    this.committed = res.nextCommitted;
    this.syncPresentedBalances();
    this.ultDraft = null;
    this.updateSessionPeakAndDiversity([{ card: res.chosenCard, isNew: res.isNew }]);
    this.storage.saveImmediate(res.nextCommitted);
    this.audio.playSignatureChord(res.chosenCard.rarity, res.isNew);
    this.pushToast(
      "ult-claim",
      i18n.m.store.ultDraftClaimed(
        res.chosenCard.handle,
        res.chosenCard.rarity,
        res.isNew,
      ),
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

  async startScoutingBlitz(): Promise<void> {
    if (!this.catalog || !this.features.scoutingBlitzEnabled) return;
    if (this.fsm.isNavLocked) return;
    if (this.fsm.state === "SUMMARY" || this.fsm.state === "CLIMAX_HOLD") {
      this.finishSummary();
    }
    this.goldenShowcaseActive = false;
    this.blitzLastReward = null;
    const mc = await this.loadMetaCore();
    const fmtHeroes = (hs: readonly string[]) => hs.map((h) => formatHeroName(h)).join(" / ");
    this.blitzSession = mc.generateScoutingBlitz(
      this.catalog,
      undefined,
      Date.now(),
      this.sessionBlitzRounds,
      {
        redactionToken: i18n.m.reveal.blitzRedactionToken,
        fallbackRedactedNote: (c) =>
          i18n.m.reveal.blitzFallbackRedactedNote({
            era: c.era,
            seasonLabel: formatSeasonLabel(c.seasonLabel),
            subRole: formatSubRole(c.subRole),
            heroes: fmtHeroes(c.signatureHeroes.slice(0, 2)),
          }),
        fallbackScoutNote: (c) =>
          i18n.m.reveal.blitzFallbackFullNote({
            handle: c.handle,
            era: c.era,
            seasonLabel: formatSeasonLabel(c.seasonLabel),
            teamName: formatTeamName(c.teamCode, c.teamName),
            subRole: formatSubRole(c.subRole),
            heroes: fmtHeroes(c.signatureHeroes),
          }),
      },
    );
    this.blitzStartedAt = Date.now();
    this.audio.playUiTick();
    this.withRevealAudio((m, eng) => m.playBlitzClueReveal(eng, 1));
  }

  playBlitzClueSound(tier: 1 | 2 | 3): void {
    this.withRevealAudio((m, eng) => m.playBlitzClueReveal(eng, tier));
  }

  playBlitzAnswerSound(correct: boolean, snipeBonus: boolean): void {
    this.withRevealAudio((m, eng) => m.playBlitzAnswer(eng, correct, snipeBonus));
  }

  async finishScoutingBlitz(
    answers: readonly ScoutingBlitzAnswerInput[],
  ): Promise<ScoutingBlitzReward | null> {
    if (!this.blitzSession) return null;
    const durationMs = Math.max(0, Date.now() - this.blitzStartedAt);
    const mc = await this.loadMetaCore();
    const reward = mc.scoreScoutingBlitz(this.blitzSession, answers);
    const prevStacks = this.committed.supply.stacks;
    const nextCommitted = mc.applyScoutingBlitzReward(this.committed, reward);
    this.committed = nextCommitted;
    this.syncPresentedBalances();
    this.blitzSession = null;
    this.blitzLastReward = reward;
    this.sessionBlitzRounds += 1;
    this.fsm = resetBreatherStreak(this.fsm);
    this.storage.saveImmediate(nextCommitted);

    const gainedStacks = Math.max(0, nextCommitted.supply.stacks - prevStacks);
    const cdrMin = reward.supplyCdrMs > 0 ? Math.round(reward.supplyCdrMs / 60_000) : 0;
    if (reward.supplyCdrMs > 0) {
      this.recordCdrPulse(i18n.m.store.cdrBlitz(cdrMin), reward.supplyCdrMs, gainedStacks);
    }

    // A-F11: 0/3 NEVER plays an ascending celebration chord!
    if (reward.correctCount === 0) {
      this.audio.playDuplicateLedger("single");
    } else if (reward.correctCount === reward.totalQuestions) {
      this.audio.playSignatureChord("SR", true);
    } else {
      this.audio.playSignatureChord("R", true);
    }

    this.pushToast(
      "blitz-done",
      i18n.m.store.blitzDoneToast({
        correct: reward.correctCount,
        total: reward.totalQuestions,
        packs: reward.corePacksEarned,
        ult: reward.ultChargeEarned,
        dust: reward.dustEarned,
        cdrMin,
      }),
      "success",
    );

    this.telemetry.recordMicroLoopObservation({ loopType: "scouting_blitz" });
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "micro_loop_action",
      loop_type: "scouting_blitz",
      duration_ms: durationMs,
      outcome_score: Math.round((reward.correctCount / Math.max(1, reward.totalQuestions)) * 100),
      packs_earned: reward.corePacksEarned,
    });
    return reward;
  }

  // =========================================================================
  // Dual-Layer Supply Station, Pin, Rested Harvest & Forge (/supply)
  // =========================================================================

  private recordCdrPulse(label: string, appliedMs: number, gainedStacks: number): void {
    this.lastCdrNotice = {
      id: Date.now(),
      label,
      appliedMs,
      gainedStacks,
    };
    this.withMetaAudio((m, eng) => {
      if (gainedStacks > 0) m.playSupplyReady(eng);
      else m.playSupplyCdrAdvance(eng);
    });
  }

  accrueSupplyNow(): void {
    const prevStacks = this.committed.supply.stacks;
    const prevRested = this.committed.supply.restedPacks;
    const nextSupply = accrueSupplyStacks(this.committed.supply, this.committed.level);
    if (
      nextSupply.stacks !== prevStacks ||
      nextSupply.restedPacks !== prevRested ||
      nextSupply.restedTicks !== this.committed.supply.restedTicks
    ) {
      this.committed = { ...this.committed, supply: nextSupply };
      this.storage.saveDebounced(this.committed);
      if (nextSupply.stacks > prevStacks) {
        this.withMetaAudio((m, eng) => m.playSupplyReady(eng));
      }
    }
  }

  async pickSupply(slotIndex: number): Promise<void> {
    try {
      const mc = await this.loadMetaCore();
      const res = mc.pickSupplySlot(this.committed, slotIndex);
      this.committed = res.nextCommitted;
      this.syncPresentedBalances();
      this.lastSupplyPickPackId = res.grantedPackId;
      this.storage.saveImmediate(res.nextCommitted);
      this.audio.playUiTick();
      const packName = getPackName(
        res.grantedPackId,
        DEFAULT_PACK_DEFINITIONS.find((p) => p.id === res.grantedPackId)?.name ??
          res.grantedPackId,
      );
      this.pushToast("supply-pick", i18n.m.store.supplyPickToast(packName), "success");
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
      this.pushToast(
        "supply-err",
        this.localizeCoreError(err, i18n.m.store.errors.supplyFailed),
        "warn",
      );
    }
  }

  async toggleSupplyPin(slotIndex: number): Promise<void> {
    try {
      const wasPinned = this.committed.supply.pinnedSlotIndex === slotIndex;
      const mc = await this.loadMetaCore();
      const next = mc.toggleSupplyPinSlot(this.committed, slotIndex);
      this.committed = next;
      this.storage.saveDebounced(next);
      this.withMetaAudio((m, eng) =>
        m.playSupplyPinRivet(eng, wasPinned ? "unlock" : "lock"),
      );
      this.pushToast(
        "supply-pin",
        wasPinned ? i18n.m.store.supplyPinUnlocked : i18n.m.store.supplyPinLocked,
        "info",
      );
      this.telemetry.recordMicroLoopObservation({ loopType: "supply_pin" });
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "micro_loop_action",
        loop_type: "supply_pin",
        duration_ms: 0,
        outcome_score: 100,
        packs_earned: 0,
      });
    } catch (err) {
      this.pushToast(
        "supply-pin-err",
        this.localizeCoreError(err, i18n.m.store.errors.supplyPinFailed),
        "warn",
      );
    }
  }

  async claimRestedHarvest(targetPackId: string): Promise<void> {
    try {
      const mc = await this.loadMetaCore();
      const next = mc.claimRestedHarvestPack(this.committed, targetPackId);
      this.committed = next;
      this.lastSupplyPickPackId = targetPackId;
      this.storage.saveImmediate(next);
      this.withMetaAudio((m, eng) => m.playRestedHarvestUnwrap(eng));
      const packName = getPackName(
        targetPackId,
        DEFAULT_PACK_DEFINITIONS.find((p) => p.id === targetPackId)?.name ?? targetPackId,
      );
      this.pushToast("rested-claim", i18n.m.store.restedClaimToast(packName), "success");
      this.telemetry.recordMicroLoopObservation({ loopType: "rested_harvest_claim" });
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "micro_loop_action",
        loop_type: "rested_harvest_claim",
        duration_ms: 0,
        outcome_score: 100,
        packs_earned: 1,
      });
    } catch (err) {
      this.pushToast(
        "rested-err",
        this.localizeCoreError(err, i18n.m.store.errors.restedFailed),
        "warn",
      );
    }
  }

  async refreshSupply(): Promise<void> {
    try {
      const hadPin = this.committed.supply.pinnedSlotIndex !== null;
      const mc = await this.loadMetaCore();
      const next = mc.refreshSupplyShelf(this.committed);
      this.committed = next;
      this.storage.saveDebounced(next);
      this.audio.playUiTick();
      if (hadPin) {
        this.withMetaAudio((m, eng) => m.playSupplyPinRivet(eng, "hold"));
      }
      this.pushToast(
        "supply-refresh",
        hadPin ? i18n.m.store.supplyRefreshPinned : i18n.m.store.supplyRefreshNormal,
        "info",
      );
    } catch (err) {
      this.pushToast(
        "supply-err",
        this.localizeCoreError(err, i18n.m.store.errors.supplyRefreshFailed),
        "warn",
      );
    }
  }

  openSupplyPickedPack(): void {
    const target = this.lastSupplyPickPackId;
    if (target && (this.committed.inventory[target] ?? 0) > 0) {
      this.committed = { ...this.committed, selectedPackId: target };
    }
    this.navigate("/");
  }

  async craft(
    recipeId: CraftRecipeId,
    options?: { targetPackId?: string; targetCardId?: string },
  ): Promise<PlayerCard | null> {
    if (!this.catalog) return null;
    try {
      const mc = await this.loadMetaCore();
      const res = mc.executeCraftRecipe(this.committed, recipeId, this.catalog, options);
      this.committed = res.nextCommitted;
      this.syncPresentedBalances();
      this.storage.saveImmediate(res.nextCommitted);
      this.audio.playSignatureChord(res.grantedCard ? res.grantedCard.rarity : "R", true);
      if (res.grantedCard) {
        this.updateSessionPeakAndDiversity([{ card: res.grantedCard, isNew: true }]);
        this.pushToast(
          "craft-card",
          i18n.m.store.craftCardToast(res.grantedCard.handle, res.grantedCard.rarity),
          "success",
        );
      } else if (res.grantedPackId) {
        this.lastSupplyPickPackId = res.grantedPackId;
        const name = getPackName(
          res.grantedPackId,
          DEFAULT_PACK_DEFINITIONS.find((p) => p.id === res.grantedPackId)?.name ??
            res.grantedPackId,
        );
        this.pushToast("craft-pack", i18n.m.store.craftPackToast(name), "success");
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
      this.pushToast(
        "craft-err",
        this.localizeCoreError(err, i18n.m.store.errors.craftFailed),
        "warn",
      );
      return null;
    }
  }

  async redeemVoucher(targetPackId: string): Promise<void> {
    try {
      const mc = await this.loadMetaCore();
      const next = mc.redeemThemePackVoucher(this.committed, targetPackId);
      this.committed = next;
      this.lastSupplyPickPackId = targetPackId;
      this.storage.saveImmediate(next);
      this.audio.playUiTick();
      this.pushToast("voucher", i18n.m.store.voucherRedeemedToast, "success");
    } catch (err) {
      this.pushToast(
        "voucher-err",
        this.localizeCoreError(err, i18n.m.store.errors.voucherFailed),
        "warn",
      );
    }
  }

  // =========================================================================
  // Binder, Micro-Folios (M14), Imprints (M13), Wishlist, Lore CDR & Roster (M15)
  // =========================================================================

  toggleFavorite(cardId: string): void {
    const exists = this.committed.favorites.includes(cardId);
    const nextFavs = exists
      ? this.committed.favorites.filter((id) => id !== cardId)
      : [...this.committed.favorites, cardId];
    this.committed = { ...this.committed, favorites: nextFavs };
    this.storage.saveDebounced(this.committed);
  }

  async toggleWishlist(cardId: string): Promise<void> {
    if (!this.catalog) return;
    try {
      const wasIn = this.committed.wishlistCardIds.includes(cardId);
      const mc = await this.loadMetaCore();
      const next = mc.toggleWishlistCard(this.committed, cardId, this.catalog);
      this.committed = next;
      this.storage.saveDebounced(next);
      if (!wasIn) {
        this.withRevealAudio((m, eng) => m.playWishlistAdd(eng));
        this.pushToast("wishlist", i18n.m.store.wishlistAddedToast, "success");
      } else {
        this.audio.playUiTick();
        this.pushToast("wishlist", i18n.m.store.wishlistRemovedToast, "info");
      }
    } catch {
      // ignore invalid card
    }
  }

  async stampImprint(cardId: string, tag: PersonalImprintTag | null): Promise<void> {
    try {
      const mc = await this.loadMetaCore();
      const next = mc.stampCardImprint(this.committed, cardId, tag);
      this.committed = next;
      this.storage.saveDebounced(next);
      if (tag !== null) {
        this.withRevealAudio((m, eng) => m.playImprintStamp(eng));
        this.pushToast(
          "imprint",
          i18n.m.store.imprintStampedToast(formatImprintLabel(tag)),
          "success",
        );
        this.telemetry.recordMicroLoopObservation({ loopType: "imprint_stamp" });
        this.telemetry.emit({
          t_rel_ms: this.telemetry.getRelativeMs(),
          type: "micro_loop_action",
          loop_type: "imprint_stamp",
          duration_ms: 0,
          outcome_score: 100,
          packs_earned: 0,
        });
      }
    } catch {
      // ignore
    }
  }

  async markLoreRead(cardId: string): Promise<void> {
    if ((this.committed.collection[cardId] ?? 0) <= 0) return;
    if (this.committed.readLoreCardIds.includes(cardId)) return;
    const mc = await this.loadMetaCore();
    const res = mc.markCardLoreRead(this.committed, cardId);
    if (res.appliedMs > 0 || res.nextCommitted.readLoreCardIds.length !== this.committed.readLoreCardIds.length) {
      this.committed = res.nextCommitted;
      this.storage.saveDebounced(res.nextCommitted);
      if (res.appliedMs > 0) {
        this.recordCdrPulse(i18n.m.store.cdrLoreRead, res.appliedMs, res.gainedStacks);
      }
    }
  }

  async sealFolio(folio: MicroFolio): Promise<boolean> {
    try {
      const mc = await this.loadMetaCore();
      const res = mc.sealCompletedFolio(this.committed, folio);
      this.committed = res.nextCommitted;
      this.storage.saveImmediate(res.nextCommitted);
      this.withMetaAudio((m, eng) => m.playFolioWaxSeal(eng));
      if (res.appliedMs > 0) {
        this.recordCdrPulse(i18n.m.store.cdrFolioSeal, res.appliedMs, res.gainedStacks);
      }
      this.pushToast("folio-seal", i18n.m.store.folioSealedToast(folio.title), "success");
      this.telemetry.recordMicroLoopObservation({ loopType: "folio_seal" });
      this.telemetry.emit({
        t_rel_ms: this.telemetry.getRelativeMs(),
        type: "micro_loop_action",
        loop_type: "folio_seal",
        duration_ms: 0,
        outcome_score: 100,
        packs_earned: 0,
      });
      return true;
    } catch (err) {
      this.pushToast(
        "folio-err",
        this.localizeCoreError(err, i18n.m.store.errors.folioIncomplete),
        "warn",
      );
      return false;
    }
  }

  async setBookmark(goal: BookmarkedGoal | null): Promise<void> {
    const mc = await this.loadMetaCore();
    this.committed = mc.setBookmarkedGoal(this.committed, goal);
    this.storage.saveDebounced(this.committed);
    this.audio.playUiTick();
    if (goal) {
      this.pushToast("bookmark", i18n.m.store.bookmarkSetToast(goal.label), "info");
    }
  }

  /** Quick-slot an owned card directly into the best available 5v5/6v6 Dream Roster slot (S3 1-sec bar). */
  async quickSlotCardIntoRoster(card: PlayerCard): Promise<boolean> {
    if (!this.catalog || !this.unlocked.dreamRoster) return false;
    const slots =
      this.committed.roster.format === "6v6"
        ? (["T1", "T2", "D1", "D2", "S1", "S2"] as const)
        : (["T1", "D1", "D2", "S1", "S2"] as const);
    const slotRoleMap: Record<DreamRosterSlotKey, "TANK" | "DAMAGE" | "SUPPORT"> = {
      T1: "TANK",
      T2: "TANK",
      D1: "DAMAGE",
      D2: "DAMAGE",
      S1: "SUPPORT",
      S2: "SUPPORT",
    };

    let chosenSlot: DreamRosterSlotKey | null = null;
    let lowestOvr = Infinity;
    for (const s of slots) {
      if (!card.eligibleRoles.includes(slotRoleMap[s])) continue;
      const curId = this.committed.roster.slots[s];
      if (!curId) {
        chosenSlot = s;
        break;
      }
      const curCard = this.catalog.cardById.get(curId);
      if (curCard && curCard.playerId === card.playerId) {
        chosenSlot = s;
        break;
      }
      if (curCard && curCard.ovr < lowestOvr) {
        lowestOvr = curCard.ovr;
        chosenSlot = s;
      }
    }
    if (!chosenSlot) return false;
    await this.setRosterSlot(chosenSlot, card.id);
    this.pushToast(
      "roster-airdrop",
      i18n.m.store.rosterAirdropToast(card.handle, chosenSlot),
      "success",
    );
    return true;
  }

  async setRosterSlot(slot: DreamRosterSlotKey, cardId: string | null): Promise<void> {
    if (!this.catalog) return;
    const mc = await this.loadMetaCore();
    const nextRoster = {
      ...this.committed.roster,
      slots: { ...this.committed.roster.slots, [slot]: cardId },
    };
    let draft: CommittedState = {
      ...this.committed,
      updatedAt: Date.now(),
      roster: nextRoster,
    };
    const evalRes = mc.evaluateTrophies(draft, this.catalog, ["roster"]);
    draft = { ...draft, trophies: evalRes.nextTrophies };

    const validation = mc.validateDreamRoster(draft.roster, draft.collection, this.catalog);
    const cdrRes = mc.recordNewRosterReactionsCdr(
      draft,
      validation.activeReactions.map((r) => r.code),
    );
    this.committed = cdrRes.nextCommitted;
    this.storage.saveDebounced(this.committed);

    if (cardId) {
      this.lastRosterCascadeTick += 1;
      this.lastRosterReactionCount = validation.activeReactions.length;
      if (validation.filledCount >= 3 || validation.activeReactions.length > 0) {
        this.withMetaAudio((m, eng) =>
          m.playRosterCascade(eng, validation.filledCount, validation.activeReactions.length),
        );
      } else {
        this.audio.playUiTick();
      }
      if (cdrRes.appliedMs > 0) {
        this.recordCdrPulse(
          i18n.m.store.cdrRosterCascade,
          cdrRes.appliedMs,
          cdrRes.gainedStacks,
        );
      }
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
      this.pushToast("trophy", i18n.m.store.rosterTrophyToast, "success");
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
  // Pacing Controls, Volume (local-only!), Lab Sandbox, Debriefing & Save
  // =========================================================================

  toggleMute(): void {
    const nextMuted = !this.committed.preferences.audioMuted;
    this.audio.setMuted(nextMuted, true);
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

  /** Local-only power-law volume control [0, 1] (NEVER emitted in telemetry!). */
  setAudioVolume(volume: number): void {
    const safe = Math.round(Math.min(1, Math.max(0, volume)) * 100) / 100;
    this.audio.setVolume(safe, true);
    this.committed = {
      ...this.committed,
      preferences: { ...this.committed.preferences, audioVolume: safe },
    };
    this.storage.saveDebounced(this.committed);
  }

  toggleFastMode(): void {
    if (!this.unlocked.fastMode) {
      this.pushToast("fast-lock", i18n.m.store.fastModeLockedToast, "info");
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
    this.audio.setSmartSuspenseProtect(next);
    this.committed = {
      ...this.committed,
      preferences: { ...this.committed.preferences, smartSuspenseProtect: next },
    };
    this.storage.saveDebounced(this.committed);
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "pacing_control_toggle",
      control: "smart_suspense",
      new_state: next,
      session_packs_so_far: this.fsm.sessionPacksOpened,
    });
  }

  toggleSlowRoll(): void {
    const next = !this.committed.preferences.slowRollEnabled;
    this.committed = {
      ...this.committed,
      preferences: { ...this.committed.preferences, slowRollEnabled: next },
    };
    this.storage.saveDebounced(this.committed);
    this.telemetry.emit({
      t_rel_ms: this.telemetry.getRelativeMs(),
      type: "pacing_control_toggle",
      control: "slow_roll",
      new_state: next,
      session_packs_so_far: this.fsm.sessionPacksOpened,
    });
  }

  async toggleGyroTilt(): Promise<void> {
    const next = !this.committed.preferences.gyroTiltEnabled;
    if (next && typeof window !== "undefined") {
      const dmo = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<"granted" | "denied">;
      };
      if (dmo && typeof dmo.requestPermission === "function") {
        try {
          const perm = await dmo.requestPermission();
          if (perm !== "granted") {
            this.pushToast("gyro-denied", i18n.m.store.gyroDeniedToast, "info");
            return;
          }
        } catch {
          this.pushToast("gyro-err", i18n.m.store.gyroUnsupportedToast, "info");
          return;
        }
      }
    }
    this.committed = {
      ...this.committed,
      preferences: { ...this.committed.preferences, gyroTiltEnabled: next },
    };
    this.storage.saveDebounced(this.committed);
  }

  setReducedMotionOverride(override: boolean | null): void {
    this.committed = {
      ...this.committed,
      preferences: { ...this.committed.preferences, reducedMotionOverride: override },
    };
    this.audio.setReducedMotion(this.isReducedMotion());
    this.syncReducedMotionDom();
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
      next ? i18n.m.store.telemetryOnToast : i18n.m.store.telemetryOffToast,
      "info",
    );
  }

  resetAnonSessionId(): void {
    const nextArms = this.telemetry.resetSessionId();
    this.arms = nextArms;
    this.pushToast("sid-reset", i18n.m.store.sidResetToast, "info");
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
    this.pushToast("sandbox", i18n.m.store.sandboxSwitchedToast(armId), "info");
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
      res.dryRun ? i18n.m.store.surveyDryRunToast : i18n.m.store.surveySubmittedToast,
      "success",
    );
    return res.ok;
  }

  exportSaveJson(): string {
    return JSON.stringify(this.committed, null, 2);
  }

  async importSaveJson(rawText: string): Promise<{ ok: boolean; summary: string }> {
    if (!this.catalog) {
      return { ok: false, summary: i18n.m.store.importCatalogNotReady };
    }
    const mc = await this.loadMetaCore();
    const res = mc.sanitizeSave(rawText, this.catalog);
    if (!res.ok) {
      return { ok: false, summary: i18n.m.store.importRejected(res.errorCode) };
    }
    this.packEffects.reset();
    this.committed = res.state;
    this.fsm = createInitialFsmContext(res.state);
    this.syncAudioPreferences();
    this.syncReducedMotionDom();
    this.storage.saveImmediate(res.state);

    const ignoredCount =
      res.warnings.ignoredCardIds.length + res.warnings.ignoredPackIds.length;
    const clampedCount =
      res.warnings.clampedFields.length + res.warnings.clampedTimestamps.length;
    return { ok: true, summary: i18n.m.store.importSuccess(ignoredCount, clampedCount) };
  }

  resetLocalSave(): void {
    this.packEffects.reset();
    this.storage.clear();
    const fresh = createInitialState();
    this.committed = this.entry.labOverride ? applyLabOverride(fresh) : fresh;
    this.fsm = createInitialFsmContext(this.committed);
    this.ultDraft = null;
    this.blitzSession = null;
    this.blitzLastReward = null;
    this.sessionBlitzRounds = 0;
    this.goldenShowcaseActive = false;
    this.sessionPeakCard = null;
    this.revealCursorPos = 0;
    this.activeSlowRoll = null;
    this.overloadCardIndex = null;
    // A-F7: explicitly restore audio engine mute/volume state on reset
    this.audio.setMuted(false);
    this.audio.setVolume(0.8);
    this.syncAudioPreferences();
    this.syncReducedMotionDom();
    this.storage.saveImmediate(this.committed);
    this.pushToast("save-reset", i18n.m.store.saveResetToast, "info");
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
