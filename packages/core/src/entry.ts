import type { EntryContext } from "./types.js";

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
 * Pure zero-DOM entry parameter parser:
 * - Strips `?from=` and `?preview=` from the address bar so shared URLs stay clean and never pollute ITT samples.
 * - Parses `?preview=reviewer` -> sets `isReviewerPreview`, `labOverride`, `telemetryDryRun` to true.
 */
export function consumeEntryParams(
  search: string,
  pathname = "/",
  hash = "",
): EntryContext {
  const pairs = parseQueryPairs(search);

  let rawPreview: string | null = null;
  let hadStrippedParams = false;
  const kept: QueryPair[] = [];

  for (const pair of pairs) {
    if (pair.key === "from") {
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

  const isReviewerPreview = rawPreview === "reviewer";
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const normalizedHash = hash && !hash.startsWith("#") ? `#${hash}` : hash;
  const cleanSearch = serializeQueryPairs(kept);
  const cleanUrl = `${normalizedPath}${cleanSearch}${normalizedHash}`;

  return {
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
