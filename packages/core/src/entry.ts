import type { EntryContext, ReturnTarget } from "./types.js";

export const RETURN_TARGETS = {
  work: {
    href: "https://tnyh0330.com/projects/ow-cards/",
    label: "work",
  },
  lab: {
    href: "https://tnyh0330.com/lab",
    label: "lab",
  },
} as const satisfies Record<string, ReturnTarget>;

interface QueryPair {
  rawKey: string;
  key: string;
  rawValue: string | null;
  value: string;
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment.replace(/\+/g, " "));
  } catch {
    return segment;
  }
}

function parseQueryPairs(search: string): QueryPair[] {
  const trimmed = search.startsWith("?") ? search.slice(1) : search;
  if (!trimmed) return [];
  const pairs: QueryPair[] = [];
  for (const part of trimmed.split("&")) {
    if (!part) continue;
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) {
      pairs.push({
        rawKey: part,
        key: safeDecode(part),
        rawValue: null,
        value: "",
      });
    } else {
      const rawKey = part.slice(0, eqIdx);
      const rawValue = part.slice(eqIdx + 1);
      pairs.push({
        rawKey,
        key: safeDecode(rawKey),
        rawValue,
        value: safeDecode(rawValue),
      });
    }
  }
  return pairs;
}

function serializeQueryPairs(pairs: readonly QueryPair[]): string {
  if (pairs.length === 0) return "";
  return (
    "?" +
    pairs
      .map((p) => (p.rawValue === null ? p.rawKey : `${p.rawKey}=${p.rawValue}`))
      .join("&")
  );
}

/**
 * Pure zero-DOM entry parameter parser enforcing DOMAIN_INTEGRATION_PLAN.md §4.3:
 * - Whitelists `?from=work|lab` to fixed portfolio return URLs (never interpolates raw input).
 * - Parses `?preview=reviewer` -> sets `isReviewerPreview`, `labOverride`, `telemetryDryRun` to true.
 * - Returns a clean relative URL with `from` and `preview` stripped so shared URLs never pollute ITT samples.
 */
export function consumeEntryParams(
  search: string,
  pathname = "/",
  hash = "",
): EntryContext {
  const pairs = parseQueryPairs(search);

  let rawFrom: string | null = null;
  let rawPreview: string | null = null;
  let hadStrippedParams = false;
  const kept: QueryPair[] = [];

  for (const pair of pairs) {
    if (pair.key === "from") {
      if (rawFrom === null) rawFrom = pair.value;
      hadStrippedParams = true;
      continue;
    }
    if (pair.key === "preview") {
      if (rawPreview === null) rawPreview = pair.value;
      hadStrippedParams = true;
      continue;
    }
    kept.push(pair);
  }

  // Strict whitelist mapping — rejects arbitrary URLs, javascript:, open redirects, etc.
  const returnTarget: ReturnTarget =
    rawFrom === "lab" ? RETURN_TARGETS.lab : RETURN_TARGETS.work;

  const isReviewerPreview = rawPreview === "reviewer";
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const normalizedHash = hash && !hash.startsWith("#") ? `#${hash}` : hash;
  const cleanSearch = serializeQueryPairs(kept);
  const cleanUrl = `${normalizedPath}${cleanSearch}${normalizedHash}`;

  return {
    returnTarget,
    isReviewerPreview,
    labOverride: isReviewerPreview,
    telemetryDryRun: isReviewerPreview,
    cleanUrl,
    hadStrippedParams,
  };
}

export interface BrowserLocationLike {
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
}

export interface BrowserHistoryLike {
  readonly state: unknown;
  replaceState(data: unknown, unused: string, url?: string | null): void;
}

/**
 * Browser adapter for consumeEntryParams (uses structural types, zero DOM lib dependency).
 * Immediately invokes history.replaceState to strip ?from= and ?preview= from the address bar.
 */
export function consumeBrowserEntryParams(
  loc: BrowserLocationLike,
  hist?: BrowserHistoryLike,
): EntryContext {
  const context = consumeEntryParams(loc.search, loc.pathname, loc.hash);
  if (context.hadStrippedParams && hist) {
    hist.replaceState(hist.state, "", context.cleanUrl);
  }
  return context;
}
