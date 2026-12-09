import {
  LOCALE_STORAGE_KEY,
  SUPPORTED_LOCALES,
  TEST_IDS,
  type BootMessages,
  type Locale,
  type UiMessages,
} from "./types.js";

export * from "./types.js";

const mkBoot = (
  htmlLang: string,
  title: string,
  brandSub: string,
  langName: string,
  langShort: string,
  levelPrefix: string,
  loadingCatalog: string,
  reloadRetry: string,
  loadErrorFallback: string,
  navAriaLabel: string,
  navPacks: string,
  navSupply: string,
  navBinder: string,
  navHonors: string,
  settingsLabel: string,
  ratesSr: string,
): BootMessages => ({
  htmlLang,
  title,
  description: "",
  brandMark: "OVERTIME",
  brandSub,
  langName,
  langShort,
  levelPrefix,
  loadingCatalog,
  reloadRetry,
  loadErrorFallback,
  navAriaLabel,
  navPacks,
  navSupply,
  navBinder,
  navHonors,
  settingsLabel,
  ratesSr,
});

/**
 * Minimal synchronous boot-shell fallback for Frame 0 before the active locale chunk loads.
 * Full localized `title` and `description` are synced from `dict.meta` as soon as `init()` finishes.
 */
export const BOOT_MESSAGES: Readonly<Record<Locale, BootMessages>> = {
  zh: mkBoot(
    "zh-CN",
    "加时纪 OVERTIME",
    "加时纪",
    "中文",
    "中",
    "Lv.",
    "载入卡库...",
    "重试",
    "加载失败",
    "主导航",
    "开包",
    "补给",
    "图鉴",
    "荣誉",
    "设置",
    "概率",
  ),
  en: mkBoot(
    "en",
    "OVERTIME",
    "",
    "English",
    "EN",
    "Lv.",
    "Loading...",
    "Retry",
    "Load failed",
    "Navigation",
    "Packs",
    "Supply",
    "Binder",
    "Honors",
    "Settings",
    "Rates",
  ),
  es: mkBoot(
    "es",
    "OVERTIME",
    "Tiempo Extra",
    "Español",
    "ES",
    "Nv.",
    "Cargando...",
    "Reintentar",
    "Error de carga",
    "Navegación",
    "Sobres",
    "Taller",
    "Álbum",
    "Honores",
    "Ajustes",
    "Tasas",
  ),
};

export function isSupportedLocale(value: unknown): value is Locale {
  return value === "zh" || value === "en" || value === "es";
}

function matchLocaleTag(tag: string): Locale | null {
  const clean = tag.trim().toLowerCase();
  return clean.startsWith("zh")
    ? "zh"
    : clean.startsWith("es")
      ? "es"
      : clean.startsWith("en")
        ? "en"
        : null;
}

/** Auto-detect initial locale: localStorage -> navigator.languages -> `"en"`. */
export function detectInitialLocale(): Locale {
  try {
    const saved = globalThis.localStorage?.getItem(LOCALE_STORAGE_KEY);
    if (isSupportedLocale(saved)) return saved;
  } catch {
    // Restricted storage — fall through to navigator
  }

  if (typeof navigator !== "undefined") {
    const langs = navigator.languages?.length
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : [];
    for (const tag of langs) {
      const hit = matchLocaleTag(tag);
      if (hit) return hit;
    }
  }
  return "en";
}

function persistLocale(locale: Locale): void {
  try {
    globalThis.localStorage?.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore restricted/quota errors (zero cookies)
  }
}

export function syncDocumentMeta(
  meta: Pick<BootMessages, "htmlLang" | "title" | "description">,
): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = meta.htmlLang;
  document.title = meta.title;
  if (meta.description) {
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", meta.description);
  }
}

export function getNextLocale(current: Locale): Locale {
  return SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(current) + 1) % 3] ?? "en";
}

// Dynamic per-locale chunk loaders (strictly excluded from entry JS bundle for Gate A5!)
const LOCALE_LOADERS: Record<Locale, () => Promise<{ default: UiMessages }>> = {
  zh: () => import("./locales/zh.js"),
  en: () => import("./locales/en.js"),
  es: () => import("./locales/es.js"),
};

/** Defensive recursive callable Proxy used only before `initI18n()` resolves. */
const EMPTY_MESSAGES_PROXY: UiMessages = (() => {
  const proxy: unknown = new Proxy(() => "", {
    get: (_t, prop) =>
      prop === Symbol.toPrimitive || prop === "toString" || prop === "valueOf"
        ? () => ""
        : proxy,
    apply: () => "",
  });
  return proxy as UiMessages;
})();

type LocaleChangeListener = (locale: Locale) => void | Promise<void>;

class I18nManager {
  locale = $state<Locale>(detectInitialLocale());
  ready = $state(false);
  loading = $state(false);
  private currentMessages = $state<UiMessages | null>(null);

  private cache = new Map<Locale, UiMessages>();
  private inFlight = new Map<Locale, Promise<UiMessages>>();
  private listeners = new Set<LocaleChangeListener>();
  private switchSeq = 0;
  private initPromise: Promise<void> | null = null;

  get boot(): BootMessages {
    return BOOT_MESSAGES[this.locale];
  }

  get m(): UiMessages {
    return this.currentMessages ?? EMPTY_MESSAGES_PROXY;
  }

  readonly testIds = TEST_IDS;

  onLocaleChange(listener: LocaleChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private applyDict(locale: Locale, dict: UiMessages): void {
    this.locale = locale;
    this.currentMessages = dict;
    this.ready = true;
    syncDocumentMeta(dict.meta);
  }

  private loadDictionary(locale: Locale): Promise<UiMessages> {
    const cached = this.cache.get(locale);
    if (cached) return Promise.resolve(cached);
    let pending = this.inFlight.get(locale);
    if (!pending) {
      pending = LOCALE_LOADERS[locale]()
        .then((mod) => {
          this.cache.set(locale, mod.default);
          this.inFlight.delete(locale);
          return mod.default;
        })
        .catch((err) => {
          this.inFlight.delete(locale);
          throw err;
        });
      this.inFlight.set(locale, pending);
    }
    return pending;
  }

  async init(): Promise<void> {
    if (this.ready && this.currentMessages) {
      syncDocumentMeta(this.currentMessages.meta);
      return;
    }
    if (this.initPromise) return this.initPromise;

    const initial = detectInitialLocale();
    this.locale = initial;
    syncDocumentMeta(BOOT_MESSAGES[initial]);
    this.loading = true;

    this.initPromise = (async () => {
      try {
        for (const cand of [initial, ...SUPPORTED_LOCALES.filter((l) => l !== initial)]) {
          try {
            this.applyDict(cand, await this.loadDictionary(cand));
            break;
          } catch {
            // Try next fallback locale
          }
        }
      } finally {
        this.loading = false;
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  async setLocale(next: Locale): Promise<void> {
    if (!isSupportedLocale(next)) return;
    if (next === this.locale && this.ready && this.currentMessages) {
      persistLocale(next);
      syncDocumentMeta(this.currentMessages.meta);
      return;
    }

    const seq = ++this.switchSeq;
    this.loading = true;
    persistLocale(next);

    try {
      const dict = await this.loadDictionary(next);
      if (seq !== this.switchSeq) return;
      this.applyDict(next, dict);
    } catch {
      if (seq !== this.switchSeq) return;
      this.locale = next;
      syncDocumentMeta(BOOT_MESSAGES[next]);
    } finally {
      if (seq === this.switchSeq) this.loading = false;
    }

    if (seq !== this.switchSeq) return;
    await Promise.all(
      Array.from(this.listeners, (fn) => Promise.resolve(fn(next)).catch(() => undefined)),
    );
  }

  async cycleLocale(): Promise<void> {
    await this.setLocale(getNextLocale(this.locale));
  }
}

export const i18n = new I18nManager();

export function initI18n(): Promise<void> {
  return i18n.init();
}
