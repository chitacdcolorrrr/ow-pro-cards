export const PRODUCTION_ORIGIN = "https://ow-cards.tnyh0330.com";

export const API_SECURITY_HEADERS: Readonly<Record<string, string>> = {
  // Intentionally omit includeSubDomains to match Route B1 & AH root domain policy.
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), interest-cohort=(), browsing-topics=()",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
};

export interface SecurityHeaderOptions {
  cacheControl?: string;
}

/**
 * Explicitly attach mandatory security headers to every Worker API response.
 * Compensates for Cloudflare's rule that public/_headers does not apply to Worker responses.
 */
export function withSecurityHeaders(
  response: Response,
  options: SecurityHeaderOptions = {},
): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(API_SECURITY_HEADERS)) {
    headers.set(name, value);
  }
  headers.set("Cache-Control", options.cacheControl ?? "no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function jsonResponse(
  body: unknown,
  status: number,
  options: SecurityHeaderOptions & { extraHeaders?: Record<string, string> } = {},
): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
  });
  if (options.extraHeaders) {
    for (const [k, v] of Object.entries(options.extraHeaders)) {
      headers.set(k, v);
    }
  }
  return withSecurityHeaders(
    new Response(JSON.stringify(body), { status, headers }),
    { cacheControl: options.cacheControl },
  );
}

function isLocalDevHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

function isLocalHttpOrigin(origin: string): URL | null {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === "http:" && isLocalDevHost(parsed.hostname)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function isAllowedOrigin(
  origin: string,
  requestUrl: URL,
  secFetchSite: string | null,
  hasCloudflareEdgeRay: boolean,
): boolean {
  if (origin === PRODUCTION_ORIGIN) {
    return true;
  }
  // Never allow non-HTTPS origins against HTTPS requests or real Cloudflare edge traffic.
  if (requestUrl.protocol !== "http:" || hasCloudflareEdgeRay) {
    return false;
  }
  const localOrigin = isLocalHttpOrigin(origin);
  // Direct local dev server (e.g. vite dev at http://127.0.0.1:5173)
  if (isLocalDevHost(requestUrl.hostname)) {
    return localOrigin !== null && localOrigin.origin === requestUrl.origin;
  }
  // `wrangler dev --local` rewrites request.url (and Origin) to http://ow-cards.tnyh0330.com/...
  // when routes declare custom_domain: true; permit local HTTP same-origin ONLY without cf-ray
  // and with explicit browser Sec-Fetch-Site: same-origin.
  if (
    requestUrl.hostname === "ow-cards.tnyh0330.com" &&
    secFetchSite === "same-origin"
  ) {
    return origin === `http://${requestUrl.hostname}` || localOrigin !== null;
  }
  return false;
}

export interface SameOriginCheck {
  ok: boolean;
  reason?: string;
}

/**
 * Strictly verify that mutating telemetry requests come from the same origin.
 * Never reads, logs, or stores client network address headers.
 */
export function verifySameOrigin(request: Request): SameOriginCheck {
  let reqUrl: URL;
  try {
    reqUrl = new URL(request.url);
  } catch {
    return { ok: false, reason: "INVALID_REQUEST_URL" };
  }

  const secFetchSite = request.headers.get("Sec-Fetch-Site")?.trim().toLowerCase() ?? null;
  const origin = request.headers.get("Origin")?.trim() ?? null;
  const hasCloudflareEdgeRay = request.headers.get("cf-ray") !== null;

  if (secFetchSite !== null && secFetchSite !== "same-origin") {
    return { ok: false, reason: "CROSS_SITE_FETCH_METADATA" };
  }

  if (
    origin !== null &&
    !isAllowedOrigin(origin, reqUrl, secFetchSite, hasCloudflareEdgeRay)
  ) {
    return { ok: false, reason: "ORIGIN_NOT_ALLOWED" };
  }

  if (secFetchSite === null && origin === null) {
    return { ok: false, reason: "MISSING_SAME_ORIGIN_SIGNAL" };
  }

  return { ok: true };
}
