import type { CommittedState } from "@ow-pro-cards/core";
import type { StorageWarningCode } from "./i18n/types.js";

export type { StorageWarningCode };

/**
 * StorageAdapter for user-requested game save persistence ONLY.
 * Telemetry session_id is strictly NEVER written to localStorage, sessionStorage, or cookies.
 */
export const SAVE_STORAGE_KEY = "ow_pro_cards_save_v1";

export interface StorageStatus {
  memoryOnly: boolean;
  warningCode: StorageWarningCode | null;
  /** Transitional fallback code mirror; UI translates `warningCode` reactively via `i18n.m.app.storageWarnings`. */
  warningMessage: string | null;
}

interface MinimalStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getLocalStorageSafe(): MinimalStorage | null {
  const host = globalThis as { localStorage?: MinimalStorage };
  return host.localStorage ?? null;
}

export class StorageAdapter {
  private memoryFallback: string | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingJson: string | null = null;
  private status: StorageStatus = {
    memoryOnly: false,
    warningCode: null,
    warningMessage: null,
  };
  private onStatusChange?: (status: StorageStatus) => void;

  constructor(onStatusChange?: (status: StorageStatus) => void) {
    this.onStatusChange = onStatusChange;
  }

  getStatus(): StorageStatus {
    return this.status;
  }

  private markDegraded(code: StorageWarningCode): void {
    if (!this.status.memoryOnly || this.status.warningCode !== code) {
      this.status = {
        memoryOnly: true,
        warningCode: code,
        warningMessage: code,
      };
      this.onStatusChange?.(this.status);
    }
  }

  readRaw(): string | null {
    if (this.status.memoryOnly) {
      return this.memoryFallback;
    }
    try {
      const store = getLocalStorageSafe();
      if (!store) {
        this.markDegraded("unsupported");
        return this.memoryFallback;
      }
      return store.getItem(SAVE_STORAGE_KEY);
    } catch {
      this.markDegraded("restricted");
      return this.memoryFallback;
    }
  }

  private writeRaw(serialized: string): boolean {
    this.memoryFallback = serialized;
    if (this.status.memoryOnly) {
      return false;
    }
    try {
      const store = getLocalStorageSafe();
      if (!store) {
        this.markDegraded("unsupported");
        return false;
      }
      store.setItem(SAVE_STORAGE_KEY, serialized);
      return true;
    } catch (err) {
      const isQuota =
        err instanceof DOMException &&
        (err.name === "QuotaExceededError" || err.code === 22);
      this.markDegraded(isQuota ? "quota" : "write_blocked");
      return false;
    }
  }

  /** Immediate synchronous write — MUST be used on TEARING -> ANTICIPATING pack commit. */
  saveImmediate(state: CommittedState): boolean {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.pendingJson = null;
    try {
      const serialized = JSON.stringify(state);
      return this.writeRaw(serialized);
    } catch {
      return false;
    }
  }

  /** 500ms trailing debounce write for non-critical preference/favorite/roster changes. */
  saveDebounced(state: CommittedState, delayMs = 500): void {
    try {
      this.pendingJson = JSON.stringify(state);
    } catch {
      return;
    }
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.flush();
    }, delayMs);
  }

  /** Synchronously flush any pending debounced write (called on pagehide / visibilitychange). */
  flush(): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.pendingJson !== null) {
      const payload = this.pendingJson;
      this.pendingJson = null;
      this.writeRaw(payload);
    }
  }

  clear(): void {
    if (this.debounceTimer !== null) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.pendingJson = null;
    this.memoryFallback = null;
    try {
      getLocalStorageSafe()?.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // Ignore clear failure in restricted mode
    }
  }
}
