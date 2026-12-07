#!/usr/bin/env node
/**
 * Read-only infrastructure health probe for tnyh0330.com x ow-cards.tnyh0330.com (Route B1).
 *
 * Security & privacy invariants:
 * - Zero external dependencies (Node built-ins + system dig/openssl/curl only).
 * - Strictly read-only: never modifies DNS/cloud state, never reads credential files or env tokens.
 * - Uses execFileSync with explicit argv arrays only (no shell interpolation).
 * - Never prints raw TXT record values (only prints SHA-256 12-hex fingerprints and counts).
 */

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import process from "node:process";

const APEX = "tnyh0330.com";
const WWW = `www.${APEX}`;
const OW_HOST = `ow-cards.${APEX}`;
const NETLIFY_APEX_LB = "apex-loadbalancer.netlify.com";
const OLD_NETLIFY_NS = "dns1.p09.nsone.net";
const GTLD_NS = "a.gtld-servers.net";
const PUBLIC_RESOLVERS = ["1.1.1.1", "8.8.8.8", "9.9.9.9"];

// Official published Cloudflare proxy IPv4 CIDR ranges (https://www.cloudflare.com/ips-v4/)
const CLOUDFLARE_IPV4_CIDRS = [
  "173.245.48.0/20",
  "103.21.244.0/22",
  "103.22.200.0/22",
  "103.31.4.0/22",
  "141.101.64.0/18",
  "108.162.192.0/18",
  "190.93.240.0/20",
  "188.114.96.0/20",
  "197.234.240.0/22",
  "198.41.128.0/17",
  "162.158.0.0/15",
  "104.16.0.0/13",
  "104.24.0.0/14",
  "172.64.0.0/13",
  "131.0.72.0/22",
];

const HOSTNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.?$/;
const IPV4_RE = /^(?:\d{1,3}\.){3}\d{1,3}$/;

let passCount = 0;
let failCount = 0;
let skipCount = 0;

function printHelp() {
  console.log(`Usage: node scripts/check-infra-health.mjs --stage=<stage> [options]

Stages (maps to ADR-001 assertions A1-A10):
  --stage=pre      Run A1 (external LB TLS/HTTP/body parity); also runs A2 if --netlify-app is given
  --stage=cf-pre   Run A2 + A3 pre-cutover gate against Cloudflare NS BEFORE touching Name.com
                   Requires: --cf-ns=<cf-ns1> --netlify-app=<sitename>.netlify.app
  --stage=cutover  Run A4 multi-resolver propagation check (1.1.1.1 / 8.8.8.8 / 9.9.9.9)
                   Optional: --cf-ns=<cf-ns1>
  --stage=post     Run A5 (.com parent NS convergence) + A6 (live main site security headers)
  --stage=cert     Run A7 post-Delete-Zone / post-renewal TLS cert & exact SAN verification
                   Optional: --min-days=<n> (default: 60)
  --stage=ow       Run A8 (OW HTTPS & strict CSP/HSTS) + A9 (true 404, anti-origin, workers.dev block)
                   Optional: --workers-dev=<worker.account.workers.dev>
  --stage=ah       Run A10 post-AH-deploy live link & /work non-404 closure check

Options:
  --netlify-app=<host>   Exact Netlify site hostname, e.g. my-site.netlify.app
  --cf-ns=<host>         Assigned Cloudflare authoritative nameserver, e.g. anna.ns.cloudflare.com
  --workers-dev=<host>   Disabled workers.dev shadow hostname to verify blocked
  --min-days=<number>    Minimum remaining cert validity days for --stage=cert (default: 60)
  --help, -h             Show this help message and exit 0

Examples:
  node scripts/check-infra-health.mjs --stage=pre
  node scripts/check-infra-health.mjs --stage=cf-pre --cf-ns=anna.ns.cloudflare.com --netlify-app=example.netlify.app
  node scripts/check-infra-health.mjs --stage=cutover --cf-ns=anna.ns.cloudflare.com
  node scripts/check-infra-health.mjs --stage=post
  node scripts/check-infra-health.mjs --stage=cert
  node scripts/check-infra-health.mjs --stage=ow --workers-dev=ow-pro-cards.example.workers.dev
  node scripts/check-infra-health.mjs --stage=ah`);
}

function parseArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
      continue;
    }
    if (!arg.startsWith("--") || !arg.includes("=")) {
      throw new Error(`Unsupported argument: ${arg} (use --key=value or --help)`);
    }
    const idx = arg.indexOf("=");
    const key = arg.slice(2, idx);
    const val = arg.slice(idx + 1).trim();
    if (!val) {
      throw new Error(`Empty value for --${key}`);
    }
    opts[key] = val;
  }
  return opts;
}

function assertSafeHost(value, label) {
  if (!value || value.startsWith("-") || !HOSTNAME_RE.test(value)) {
    throw new Error(`Invalid ${label}: "${value}"`);
  }
  return value.replace(/\.$/, "").toLowerCase();
}

function assertSafeIpOrHost(value, label) {
  if (IPV4_RE.test(value)) {
    const octets = value.split(".").map(Number);
    if (octets.every((n) => n >= 0 && n <= 255)) return value;
  }
  return assertSafeHost(value, label);
}

function ipv4ToUint32(ip) {
  if (!IPV4_RE.test(ip)) return null;
  const parts = ip.split(".").map(Number);
  if (parts.some((p) => p < 0 || p > 255)) return null;
  return (((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0);
}

function isCloudflareProxyIp(ip) {
  const ipNum = ipv4ToUint32(ip);
  if (ipNum === null) return false;
  for (const cidr of CLOUDFLARE_IPV4_CIDRS) {
    const [baseIp, bitsStr] = cidr.split("/");
    const bits = Number(bitsStr);
    const baseNum = ipv4ToUint32(baseIp);
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    if ((ipNum & mask) === (baseNum & mask)) return true;
  }
  return false;
}

function sha256Hex(text, len = 12) {
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, len);
}

function runCmd(bin, args, { input, timeout = 15000, allowFail = false } = {}) {
  try {
    return execFileSync(bin, args, {
      input,
      encoding: "utf8",
      timeout,
      maxBuffer: 10 * 1024 * 1024,
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch (err) {
    if (allowFail) {
      return {
        failed: true,
        status: err.status ?? 1,
        stdout: String(err.stdout ?? ""),
        stderr: String(err.stderr ?? err.message ?? ""),
      };
    }
    const detail = String(err.stderr || err.message || "").trim().split("\n")[0];
    throw new Error(`${bin} ${args[0] ?? ""} failed: ${detail}`);
  }
}

function digShort(name, type, server = null) {
  const safeName = assertSafeHost(name, "DNS name");
  const args = ["+short", "+time=4", "+tries=1"];
  if (server) {
    args.push(`@${assertSafeIpOrHost(server, "DNS server")}`);
  }
  args.push(safeName, type);
  const out = runCmd("dig", args);
  return out
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}

function digDetailed(name, type, server) {
  const safeName = assertSafeHost(name, "DNS name");
  const safeServer = assertSafeIpOrHost(server, "DNS server");
  const out = runCmd("dig", [
    "+noall",
    "+comments",
    "+answer",
    "+authority",
    "+time=4",
    "+tries=1",
    `@${safeServer}`,
    safeName,
    type,
  ]);
  const statusMatch = out.match(/status:\s*([A-Z]+)/);
  const status = statusMatch ? statusMatch[1] : "UNKNOWN";
  const answers = [];
  const authorities = [];
  let section = null;
  for (const rawLine of out.split("\n")) {
    const line = rawLine.trim();
    if (line.startsWith(";; ANSWER SECTION:")) {
      section = "answer";
      continue;
    }
    if (line.startsWith(";; AUTHORITY SECTION:")) {
      section = "authority";
      continue;
    }
    if (!line || line.startsWith(";")) continue;
    const cols = line.split(/\s+/);
    if (cols.length < 5) continue;
    const rec = {
      name: cols[0],
      ttl: Number(cols[1]),
      type: cols[3],
      value: cols.slice(4).join(" "),
    };
    if (section === "answer") answers.push(rec);
    if (section === "authority") authorities.push(rec);
  }
  return { status, answers, authorities };
}

function fingerprintTxtRecords(records) {
  const normalized = [...records].map((r) => r.trim()).filter(Boolean).sort();
  return {
    count: normalized.length,
    hash12: sha256Hex(normalized.join("\n"), 12),
  };
}

function inspectTlsCert(connectTarget, sniHost) {
  const safeConnect = assertSafeIpOrHost(connectTarget, "TLS connect target");
  const safeSni = assertSafeHost(sniHost, "TLS SNI host");
  const sclient = runCmd(
    "openssl",
    ["s_client", "-connect", `${safeConnect}:443`, "-servername", safeSni],
    { input: "", allowFail: true },
  );
  const rawCert = typeof sclient === "string" ? sclient : sclient.stdout;
  if (!rawCert.includes("-----BEGIN CERTIFICATE-----")) {
    throw new Error(`No TLS certificate received from ${safeConnect} (SNI=${safeSni})`);
  }
  const parsed = runCmd(
    "openssl",
    ["x509", "-noout", "-subject", "-issuer", "-dates", "-serial", "-ext", "subjectAltName"],
    { input: rawCert },
  );
  const getField = (prefix) => {
    const line = parsed.split("\n").find((l) => l.startsWith(prefix));
    return line ? line.slice(prefix.length).trim() : "";
  };
  const notBefore = getField("notBefore=");
  const notAfter = getField("notAfter=");
  const serial = getField("serial=");
  const subject = getField("subject=");
  const issuer = getField("issuer=");
  const sanLines = parsed
    .split("\n")
    .filter((l) => l.includes("DNS:"))
    .join(" ");
  const sans = [...sanLines.matchAll(/DNS:([^\s,]+)/g)].map((m) => m[1].toLowerCase());
  const expiryMs = Date.parse(notAfter);
  if (Number.isNaN(expiryMs)) {
    throw new Error(`Unable to parse cert notAfter="${notAfter}"`);
  }
  const daysRemaining = (expiryMs - Date.now()) / (1000 * 60 * 60 * 24);
  return { subject, issuer, serial, notBefore, notAfter, sans, daysRemaining };
}

function parseHttpHeaders(rawHeaders) {
  const blocks = rawHeaders
    .replace(/\r\n/g, "\n")
    .trim()
    .split(/\n\n+/)
    .filter(Boolean);
  const lastBlock = blocks[blocks.length - 1] ?? "";
  const lines = lastBlock.split("\n").filter(Boolean);
  const statusLine = lines[0] ?? "";
  const statusMatch = statusLine.match(/^HTTP\/[0-9.]+\s+(\d{3})/);
  const status = statusMatch ? Number(statusMatch[1]) : 0;
  const headers = new Map();
  for (const line of lines.slice(1)) {
    const sep = line.indexOf(":");
    if (sep <= 0) continue;
    const key = line.slice(0, sep).trim().toLowerCase();
    const val = line.slice(sep + 1).trim();
    if (headers.has(key)) {
      headers.set(key, `${headers.get(key)}; ${val}`);
    } else {
      headers.set(key, val);
    }
  }
  return { statusLine, status, headers };
}

function httpRequest(url, { method = "GET", resolve = [], extraHeaders = [], body = null, includeBody = false, allowFail = false } = {}) {
  const args = ["-sS", "--max-time", "10"];
  if (!includeBody && method === "HEAD") {
    // -I sends HEAD and prints response headers to stdout once; do NOT combine with -D -
    args.push("-I");
  } else {
    args.push("-D", "-");
    if (method !== "GET") {
      args.push("-X", method);
    }
    if (!includeBody) {
      args.push("-o", "/dev/null");
    }
  }
  for (const entry of resolve) {
    args.push("--resolve", entry);
  }
  for (const h of extraHeaders) {
    args.push("-H", h);
  }
  if (body !== null) {
    args.push("--data", body);
  }
  args.push(url);

  const out = runCmd("curl", args, { allowFail });
  if (typeof out !== "string") {
    return { failed: true, error: out.stderr.trim() || `curl exit ${out.status}` };
  }
  const normalized = out.replace(/\r\n/g, "\n");
  if (!includeBody) {
    const parsed = parseHttpHeaders(normalized);
    return { failed: false, ...parsed, body: "" };
  }
  const splitIdx = normalized.indexOf("\n\n");
  const rawHead = splitIdx >= 0 ? normalized.slice(0, splitIdx) : normalized;
  const respBody = splitIdx >= 0 ? normalized.slice(splitIdx + 2) : "";
  const parsed = parseHttpHeaders(rawHead);
  return { failed: false, ...parsed, body: respBody };
}

function check(id, label, fn) {
  try {
    const detail = fn();
    passCount += 1;
    console.log(`[PASS] ${id} | ${label}${detail ? ` -> ${detail}` : ""}`);
  } catch (err) {
    failCount += 1;
    console.error(`[FAIL] ${id} | ${label} -> ${err.message}`);
  }
}

function skip(id, label, reason) {
  skipCount += 1;
  console.log(`[SKIP] ${id} | ${label} -> ${reason}`);
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

function assertMainSiteHeaders(headers, { expectNoindex = false, context = "" } = {}) {
  const prefix = context ? `${context}: ` : "";
  const server = (headers.get("server") ?? "").toLowerCase();
  assert(server === "netlify", `${prefix}expected server=Netlify, got "${headers.get("server") ?? ""}"`);
  const hsts = (headers.get("strict-transport-security") ?? "").toLowerCase();
  assert(hsts.includes("max-age=31536000"), `${prefix}missing HSTS max-age=31536000`);
  assert(!hsts.includes("includesubdomains"), `${prefix}FORBIDDEN includeSubDomains detected in HSTS: "${hsts}"`);
  assert((headers.get("x-frame-options") ?? "").toLowerCase() === "deny", `${prefix}X-Frame-Options != DENY`);
  assert((headers.get("x-content-type-options") ?? "").toLowerCase() === "nosniff", `${prefix}X-Content-Type-Options != nosniff`);
  assert((headers.get("referrer-policy") ?? "").toLowerCase() === "no-referrer", `${prefix}Referrer-Policy != no-referrer`);
  const csp = headers.get("content-security-policy") ?? "";
  assert(csp.includes("default-src 'self'") && csp.includes("frame-ancestors 'none'"), `${prefix}unexpected CSP`);
  const robots = (headers.get("x-robots-tag") ?? "").toLowerCase();
  if (expectNoindex) {
    assert(
      robots.includes("noindex") && robots.includes("nofollow") && robots.includes("noarchive"),
      `${prefix}missing noindex/nofollow/noarchive on tool path`,
    );
  } else {
    assert(!robots.includes("noindex"), `${prefix}unexpected noindex on public portfolio route`);
  }
}

function getDynamicNetlifyLbIps() {
  const ips = digShort(NETLIFY_APEX_LB, "A").filter((x) => IPV4_RE.test(x));
  assert(ips.length > 0, `Could not resolve any A records for ${NETLIFY_APEX_LB}`);
  return ips.sort();
}

function runA1() {
  const currentIps = digShort(APEX, "A").filter((x) => IPV4_RE.test(x));
  const lbIps = getDynamicNetlifyLbIps();

  check("A1.1", `Resolve ${NETLIFY_APEX_LB} dual IPv4 & zero AAAA`, () => {
    const lbAaaa = digShort(NETLIFY_APEX_LB, "AAAA");
    assert(lbAaaa.length === 0, `Unexpected AAAA on ${NETLIFY_APEX_LB}: ${lbAaaa.join(", ")}`);
    assert(lbIps.every((ip) => !isCloudflareProxyIp(ip)), `LB IP matched CF proxy CIDR: ${lbIps.join(", ")}`);
    return `A=[${lbIps.join(", ")}], AAAA=[]`;
  });

  const baselineIp = currentIps[0] ?? lbIps[0];
  let baselineCertSerial = "";
  const baselineBodies = new Map();
  const contentPaths = ["/", "/work", "/lab", "/xuanji/", "/yyslsyz/"];

  check("A1.2", `Inspect TLS cert parity on current (${baselineIp}) vs external LB [${lbIps.join(", ")}]`, () => {
    const baseCert = inspectTlsCert(baselineIp, APEX);
    baselineCertSerial = baseCert.serial;
    assert(baseCert.daysRemaining > 15, `Current cert expires in ${baseCert.daysRemaining.toFixed(1)}d (<15d)`);
    for (const ip of lbIps) {
      for (const sni of [APEX, WWW]) {
        const cert = inspectTlsCert(ip, sni);
        assert(cert.serial === baselineCertSerial, `Serial mismatch on ${ip} (${sni}): ${cert.serial} != ${baselineCertSerial}`);
        assert(cert.daysRemaining > 15, `Cert on ${ip} expires in ${cert.daysRemaining.toFixed(1)}d (<15d)`);
      }
    }
    return `serial=${baselineCertSerial.slice(0, 12)}... notAfter="${baseCert.notAfter}" (${baseCert.daysRemaining.toFixed(1)}d left) SAN=[${baseCert.sans.join(", ")}]`;
  });

  check("A1.3", `Capture baseline HTML SHA-256 & headers via ${baselineIp}`, () => {
    for (const p of contentPaths) {
      const res = httpRequest(`https://${APEX}${p}`, {
        resolve: [`${APEX}:443:${baselineIp}`],
        includeBody: true,
      });
      assert(res.status === 200, `${p} returned HTTP ${res.status}`);
      assertMainSiteHeaders(res.headers, {
        expectNoindex: p === "/xuanji/" || p === "/yyslsyz/",
        context: `${baselineIp}${p}`,
      });
      baselineBodies.set(p, sha256Hex(res.body, 16));
    }
    return `captured ${contentPaths.length} paths`;
  });

  check("A1.4", `Simulate all endpoints & redirects across external LB [${lbIps.join(", ")}]`, () => {
    let checked = 0;
    for (const ip of lbIps) {
      const resMap = [
        `${APEX}:443:${ip}`,
        `${APEX}:80:${ip}`,
        `${WWW}:443:${ip}`,
        `${WWW}:80:${ip}`,
      ];
      for (const p of contentPaths) {
        const res = httpRequest(`https://${APEX}${p}`, { resolve: resMap, includeBody: true });
        assert(res.status === 200, `${ip} https://${APEX}${p} -> HTTP ${res.status}`);
        assertMainSiteHeaders(res.headers, {
          expectNoindex: p === "/xuanji/" || p === "/yyslsyz/",
          context: `${ip}${p}`,
        });
        const hash = sha256Hex(res.body, 16);
        assert(hash === baselineBodies.get(p), `${ip} body mismatch on ${p}: ${hash} != ${baselineBodies.get(p)}`);
        checked += 1;
      }
      const httpApex = httpRequest(`http://${APEX}/`, { method: "HEAD", resolve: resMap });
      assert(httpApex.status === 301 && httpApex.headers.get("location") === `https://${APEX}/`,
        `${ip} http://${APEX}/ expected 301 -> https://${APEX}/, got ${httpApex.status} -> ${httpApex.headers.get("location")}`);
      checked += 1;

      const httpsWww = httpRequest(`https://${WWW}/`, { method: "HEAD", resolve: resMap });
      assert(httpsWww.status === 301 && httpsWww.headers.get("location") === `https://${APEX}/`,
        `${ip} https://${WWW}/ expected 301 -> https://${APEX}/, got ${httpsWww.status} -> ${httpsWww.headers.get("location")}`);
      checked += 1;

      const httpWww = httpRequest(`http://${WWW}/`, { method: "HEAD", resolve: resMap });
      assert(httpWww.status === 301 && httpWww.headers.get("location") === `https://${WWW}/`,
        `${ip} http://${WWW}/ expected 301 -> https://${WWW}/, got ${httpWww.status} -> ${httpWww.headers.get("location")}`);
      checked += 1;
    }
    return `${checked}/${lbIps.length * 8} endpoint + SHA-256 + header assertions matched 100%`;
  });
}

function runA2(netlifyAppHost) {
  const safeTarget = assertSafeHost(netlifyAppHost, "--netlify-app");
  assert(safeTarget.endsWith(".netlify.app"), `--netlify-app must end with .netlify.app, got "${safeTarget}"`);

  check("A2", `Verify ${safeTarget} ownership & simulate ${WWW} (TLS + 301)`, () => {
    // 1. Verify the .netlify.app site actually exists and belongs to tnyh0330.com (guards against wildcard DNS false positives)
    const siteRes = httpRequest(`https://${safeTarget}/`, { method: "GET", includeBody: true });
    assert(
      siteRes.status !== 404,
      `Nonexistent Netlify site "${safeTarget}" (HTTP 404) — verify exact sitename in Netlify dashboard`,
    );
    let ownershipProof = "";
    if (siteRes.status === 200) {
      const apexRes = httpRequest(`https://${APEX}/`, { method: "GET", includeBody: true });
      assert(apexRes.status === 200, `Could not fetch live baseline https://${APEX}/ (HTTP ${apexRes.status})`);
      // Netlify injects a 3-line hosting banner comment only on *.netlify.app default domains
      const stripNetlifyComment = (html) =>
        html.replace(/<!--\s*This site is hosted on Netlify\.[\s\S]*?-->\r?\n?/g, "");
      const siteHash = sha256Hex(stripNetlifyComment(siteRes.body), 16);
      const apexHash = sha256Hex(stripNetlifyComment(apexRes.body), 16);
      const linkHeader = siteRes.headers.get("link") ?? "";
      const canonicalOk = linkHeader.includes(`<https://${APEX}/>; rel="canonical"`);
      assert(
        siteHash === apexHash,
        `Site ownership mismatch: https://${safeTarget}/ body sha256:${siteHash} != https://${APEX}/ sha256:${apexHash}`,
      );
      ownershipProof = `bodyMatch=sha256:${siteHash}${canonicalOk ? ", canonical=OK" : ""}`;
    } else if ([301, 302, 307, 308].includes(siteRes.status)) {
      const loc = siteRes.headers.get("location") ?? "";
      assert(
        loc.startsWith(`https://${APEX}/`),
        `Site ownership mismatch: https://${safeTarget}/ redirects to "${loc}", expected https://${APEX}/`,
      );
      ownershipProof = `redirectsTo=${loc}`;
    } else {
      throw new Error(`Unexpected HTTP ${siteRes.status} from https://${safeTarget}/`);
    }

    // 2. Verify TLS & 301 redirect behavior on the resolved target IP
    const targetIps = digShort(safeTarget, "A").filter((x) => IPV4_RE.test(x));
    assert(targetIps.length > 0, `No A records resolved for ${safeTarget}`);
    const ip = targetIps[0];
    const cert = inspectTlsCert(ip, WWW);
    assert(cert.daysRemaining > 15, `Cert on ${safeTarget} (${ip}) expires in ${cert.daysRemaining.toFixed(1)}d`);
    const wwwRes = httpRequest(`https://${WWW}/`, {
      method: "HEAD",
      resolve: [`${WWW}:443:${ip}`],
    });
    assert(
      wwwRes.status === 301 && wwwRes.headers.get("location") === `https://${APEX}/`,
      `Expected 301 -> https://${APEX}/ via ${safeTarget} (${ip}), got ${wwwRes.status} -> ${wwwRes.headers.get("location")}`,
    );
    const httpApexRes = httpRequest(`http://${APEX}/`, {
      method: "HEAD",
      resolve: [`${APEX}:80:${ip}`],
    });
    assert(
      httpApexRes.status === 301 && httpApexRes.headers.get("location") === `https://${APEX}/`,
      `Expected http://${APEX}/ 301 -> https://${APEX}/ via ${ip}, got ${httpApexRes.status}`,
    );
    return `${ownershipProof}, targetIp=${ip}, certValid=${cert.daysRemaining.toFixed(1)}d, https://${WWW}/ -> 301 https://${APEX}/`;
  });
}

function runA3(cfNsHost, netlifyAppHost) {
  const safeCfNs = assertSafeHost(cfNsHost, "--cf-ns");
  const safeNetlifyApp = assertSafeHost(netlifyAppHost, "--netlify-app");
  const expectedLbIps = new Set(getDynamicNetlifyLbIps());

  check("A3.1", `Pre-cutover @${safeCfNs}: apex A matches ${NETLIFY_APEX_LB} & zero CF proxy IP`, () => {
    const cfApexA = digShort(APEX, "A", safeCfNs).filter((x) => IPV4_RE.test(x));
    assert(cfApexA.length > 0, `No A records returned by @${safeCfNs} for ${APEX}`);
    const cfProxied = cfApexA.filter((ip) => isCloudflareProxyIp(ip));
    assert(cfProxied.length === 0, `ORANGE CLOUD DETECTED! CF proxy IP(s) returned: [${cfProxied.join(", ")}]`);
    const unexpected = cfApexA.filter((ip) => !expectedLbIps.has(ip));
    assert(
      unexpected.length === 0,
      `Unexpected apex A IP(s) [${unexpected.join(", ")}] not in ${NETLIFY_APEX_LB} set [${[...expectedLbIps].join(", ")}]`,
    );
    return `A=[${cfApexA.sort().join(", ")}] (gray cloud verified)`;
  });

  check("A3.2", `Pre-cutover @${safeCfNs}: zero AAAA on apex & www, zero manual CAA`, () => {
    const apexAaaa = digShort(APEX, "AAAA", safeCfNs).filter((x) => x.includes(":"));
    // Querying AAAA on a CNAME owner returns the CNAME target line in dig +short; only colon-delimited IPv6 values are real AAAA records
    const wwwAaaa = digShort(WWW, "AAAA", safeCfNs).filter((x) => x.includes(":"));
    const apexCaa = digShort(APEX, "CAA", safeCfNs);
    assert(apexAaaa.length === 0, `Stale apex AAAA found: [${apexAaaa.join(", ")}]`);
    assert(wwwAaaa.length === 0, `Stale www AAAA found: [${wwwAaaa.join(", ")}]`);
    assert(apexCaa.length === 0, `Manual CAA found (risks blocking Let's Encrypt): [${apexCaa.join(", ")}]`);
    return `apex AAAA=[], www AAAA=[], apex CAA=[]`;
  });

  check("A3.3", `Pre-cutover @${safeCfNs}: ${WWW} CNAME -> ${safeNetlifyApp}`, () => {
    const cnames = digShort(WWW, "CNAME", safeCfNs).map((c) => c.replace(/\.$/, "").toLowerCase());
    assert(cnames.length === 1 && cnames[0] === safeNetlifyApp,
      `Expected CNAME=${safeNetlifyApp}, got [${cnames.join(", ")}]`);
    return `CNAME=${cnames[0]}`;
  });

  check("A3.4", `Pre-cutover @${safeCfNs}: apex TXT SHA-256 parity vs ${OLD_NETLIFY_NS} (redacted)`, () => {
    const oldTxt = fingerprintTxtRecords(digShort(APEX, "TXT", OLD_NETLIFY_NS));
    const cfTxt = fingerprintTxtRecords(digShort(APEX, "TXT", safeCfNs));
    assert(oldTxt.count > 0, `Baseline ${OLD_NETLIFY_NS} returned 0 TXT records (unexpected)`);
    assert(
      oldTxt.count === cfTxt.count && oldTxt.hash12 === cfTxt.hash12,
      `TXT fingerprint mismatch: old(count=${oldTxt.count}, sha256:${oldTxt.hash12}) != cf(count=${cfTxt.count}, sha256:${cfTxt.hash12})`,
    );
    return `count=${cfTxt.count}, sha256:${cfTxt.hash12} (100% match, plaintext redacted)`;
  });
}

function runA4(cfNsHost = null) {
  const lbIps = new Set(getDynamicNetlifyLbIps());
  const resolvers = [...PUBLIC_RESOLVERS];
  if (cfNsHost) resolvers.push(assertSafeHost(cfNsHost, "--cf-ns"));

  check("A4", `Multi-resolver consistency across [${resolvers.join(", ")}]`, () => {
    const txtHashes = new Set();
    const summaries = [];
    for (const r of resolvers) {
      const aRes = digDetailed(APEX, "A", r);
      assert(aRes.status === "NOERROR", `Resolver ${r} returned status=${aRes.status} for A`);
      const aIps = aRes.answers.filter((rec) => rec.type === "A").map((rec) => rec.value);
      assert(aIps.length > 0, `Resolver ${r} returned 0 A records`);
      const cfProxied = aIps.filter((ip) => isCloudflareProxyIp(ip));
      assert(cfProxied.length === 0, `Resolver ${r} returned Cloudflare proxy IP(s): [${cfProxied.join(", ")}]`);

      const nsRes = digDetailed(APEX, "NS", r);
      const nsList = nsRes.answers.filter((rec) => rec.type === "NS").map((rec) => rec.value.toLowerCase());
      const onCf = nsList.length > 0 && nsList.every((n) => n.endsWith(".ns.cloudflare.com."));

      const aaaaRes = digDetailed(APEX, "AAAA", r);
      const aaaaIps = aaaaRes.answers.filter((rec) => rec.type === "AAAA").map((rec) => rec.value);
      if (onCf) {
        assert(aaaaIps.length === 0, `Resolver ${r} already on CF NS still has AAAA: [${aaaaIps.join(", ")}]`);
        const badA = aIps.filter((ip) => !lbIps.has(ip));
        assert(badA.length === 0, `Resolver ${r} on CF NS returned non-LB A IP(s): [${badA.join(", ")}]`);
      }

      const txtFp = fingerprintTxtRecords(digShort(APEX, "TXT", r));
      assert(txtFp.count > 0, `Resolver ${r} returned 0 TXT records`);
      txtHashes.add(txtFp.hash12);
      summaries.push(`${r}:${onCf ? "CF" : "old/mixed"}(A=${aIps.length},AAAA=${aaaaIps.length},TXT=sha256:${txtFp.hash12})`);
    }
    assert(txtHashes.size === 1, `TXT SHA-256 diverged across resolvers: [${[...txtHashes].join(", ")}]`);
    return summaries.join(" | ");
  });
}

function runA5() {
  check("A5.1", `Parent gTLD (@${GTLD_NS}) NS delegation converged strictly to 2 Cloudflare NS`, () => {
    const res = digDetailed(APEX, "NS", GTLD_NS);
    const nsRecords = res.authorities
      .filter((r) => r.type === "NS")
      .map((r) => r.value.toLowerCase())
      .sort();
    assert(nsRecords.length === 2, `Expected exactly 2 NS at ${GTLD_NS}, got ${nsRecords.length}: [${nsRecords.join(", ")}]`);
    assert(
      nsRecords.every((n) => n.endsWith(".ns.cloudflare.com.")),
      `Split-brain or non-Cloudflare NS detected: [${nsRecords.join(", ")}]`,
    );
    const ds = digShort(APEX, "DS", GTLD_NS);
    return `NS=[${nsRecords.join(", ")}], DS=${ds.length === 0 ? "none(unsigned)" : `${ds.length} record(s)`}`;
  });

  check("A5.2", `Public resolvers [${PUBLIC_RESOLVERS.join(", ")}] show zero AAAA & zero CF proxy IP`, () => {
    const lbIps = new Set(getDynamicNetlifyLbIps());
    for (const r of PUBLIC_RESOLVERS) {
      const aIps = digShort(APEX, "A", r).filter((x) => IPV4_RE.test(x));
      const aaaaIps = digShort(APEX, "AAAA", r);
      assert(aIps.length > 0 && aIps.every((ip) => lbIps.has(ip) && !isCloudflareProxyIp(ip)),
        `Resolver ${r} unexpected A=[${aIps.join(", ")}]`);
      assert(aaaaIps.length === 0, `Resolver ${r} still has AAAA=[${aaaaIps.join(", ")}]`);
    }
    return `all 3 resolvers converged on external LB IPv4 only`;
  });
}

function runA6() {
  check("A6", `Live https://${APEX} & https://${WWW} security headers zero regression`, () => {
    const paths = ["/", "/work", "/lab", "/xuanji/", "/yyslsyz/"];
    for (const p of paths) {
      const res = httpRequest(`https://${APEX}${p}`, { method: "HEAD" });
      assert(res.status === 200, `https://${APEX}${p} -> HTTP ${res.status}`);
      assertMainSiteHeaders(res.headers, {
        expectNoindex: p === "/xuanji/" || p === "/yyslsyz/",
        context: p,
      });
    }
    const httpApex = httpRequest(`http://${APEX}/`, { method: "HEAD" });
    assert(httpApex.status === 301 && httpApex.headers.get("location") === `https://${APEX}/`,
      `http://${APEX}/ -> ${httpApex.status} ${httpApex.headers.get("location")}`);
    const wwwRes = httpRequest(`https://${WWW}/`, { method: "HEAD" });
    assert(wwwRes.status === 301 && wwwRes.headers.get("location") === `https://${APEX}/`,
      `https://${WWW}/ -> ${wwwRes.status} ${wwwRes.headers.get("location")}`);
    return `all 7 live main-site endpoints verified (Netlify + exact CSP + HSTS without includeSubDomains)`;
  });
}

function runA7(minDays = 60) {
  check("A7", `Post-renewal cert check: exact HTTP-01 SAN (${APEX} + ${WWW}) & >=${minDays}d remaining`, () => {
    const certApex = inspectTlsCert(APEX, APEX);
    const certWww = inspectTlsCert(WWW, WWW);
    assert(certApex.serial === certWww.serial, `Apex and www serve different cert serials`);

    const hasExactApex = certApex.sans.includes(APEX);
    const hasExactWww = certApex.sans.includes(WWW);
    const hasWildcard = certApex.sans.includes(`*.${APEX}`);

    if (hasWildcard && !hasExactWww) {
      throw new Error(
        `Still serving legacy Netlify DNS wildcard cert (SAN=[${certApex.sans.join(", ")}], notAfter="${certApex.notAfter}", ${certApex.daysRemaining.toFixed(1)}d left). ` +
        `If >10d before expiry, DO NOT spam Renew; re-run this check on 2027-01-14!`,
      );
    }
    assert(hasExactApex && hasExactWww, `Expected exact SAN [${APEX}, ${WWW}], got [${certApex.sans.join(", ")}]`);
    assert(
      certApex.daysRemaining >= minDays,
      `Cert validity ${certApex.daysRemaining.toFixed(1)}d < required ${minDays}d (notAfter="${certApex.notAfter}")`,
    );
    return `serial=${certApex.serial.slice(0, 12)}... notAfter="${certApex.notAfter}" (${certApex.daysRemaining.toFixed(1)}d left) SAN=[${certApex.sans.join(", ")}]`;
  });
}

function assertOwStrictHeaders(headers, context) {
  const csp = headers.get("content-security-policy") ?? "";
  assert(csp.includes("default-src 'none'"), `${context}: CSP missing default-src 'none'`);
  assert(csp.includes("font-src 'self'"), `${context}: CSP missing font-src 'self'`);
  assert(csp.includes("connect-src 'self'"), `${context}: CSP missing connect-src 'self'`);
  assert(csp.includes("frame-ancestors 'none'"), `${context}: CSP missing frame-ancestors 'none'`);
  const scriptSrc = csp
    .split(";")
    .map((d) => d.trim())
    .find((d) => d.startsWith("script-src "));
  assert(scriptSrc && scriptSrc.includes("'self'") && !scriptSrc.includes("'unsafe-inline'"),
    `${context}: script-src must be strict 'self' without 'unsafe-inline', got "${scriptSrc ?? ""}"`);
  const hsts = (headers.get("strict-transport-security") ?? "").toLowerCase();
  assert(hsts.includes("max-age=31536000"), `${context}: missing HSTS max-age=31536000`);
  assert(!hsts.includes("includesubdomains"), `${context}: HSTS must NOT include includeSubDomains`);
  assert((headers.get("x-frame-options") ?? "").toLowerCase() === "deny", `${context}: X-Frame-Options != DENY`);
  assert((headers.get("x-content-type-options") ?? "").toLowerCase() === "nosniff", `${context}: X-Content-Type-Options != nosniff`);
  assert((headers.get("referrer-policy") ?? "").toLowerCase() === "no-referrer", `${context}: Referrer-Policy != no-referrer`);
}

function runA8AndA9(workersDevHost = null) {
  check("A8.1", `OW HTTP->HTTPS redirect & valid edge TLS on ${OW_HOST}`, () => {
    const httpRes = httpRequest(`http://${OW_HOST}/`, { method: "HEAD" });
    assert(
      (httpRes.status === 301 || httpRes.status === 308) &&
      (httpRes.headers.get("location") ?? "").startsWith(`https://${OW_HOST}/`),
      `Expected 301/308 -> https://${OW_HOST}/, got ${httpRes.status} -> ${httpRes.headers.get("location")}`,
    );
    const cert = inspectTlsCert(OW_HOST, OW_HOST);
    assert(cert.daysRemaining > 15, `OW cert expires in ${cert.daysRemaining.toFixed(1)}d`);
    return `HTTP ${httpRes.status} -> HTTPS, cert valid ${cert.daysRemaining.toFixed(1)}d (SAN=[${cert.sans.join(", ")}])`;
  });

  check("A8.2", `OW root (/) & deep link (/honors/lab) 200 + strict CSP 'self' + security headers`, () => {
    for (const p of ["/", "/honors/lab"]) {
      const res = httpRequest(`https://${OW_HOST}${p}`, {
        method: "GET",
        includeBody: false,
        extraHeaders: ["Sec-Fetch-Mode: navigate", "Accept: text/html"],
      });
      assert(res.status === 200, `https://${OW_HOST}${p} -> HTTP ${res.status}`);
      assertOwStrictHeaders(res.headers, p);
    }
    return `both / and /honors/lab passed strict CSP/HSTS/XFO/nosniff/no-referrer`;
  });

  check("A9.1", `OW missing hashed asset returns true 404 (not 200 HTML)`, () => {
    const res = httpRequest(`https://${OW_HOST}/assets/nonexistent-health-probe.js`, { method: "HEAD" });
    assert(res.status === 404, `Expected true 404, got HTTP ${res.status}`);
    return `HTTP 404 verified`;
  });

  check("A9.2", `OW cross-origin POST /api/v1/events rejected with 403 + security headers`, () => {
    const res = httpRequest(`https://${OW_HOST}/api/v1/events`, {
      method: "POST",
      extraHeaders: [
        "Content-Type: application/json",
        "Origin: https://evil.example",
        "Sec-Fetch-Site: cross-site",
      ],
      body: "{}",
    });
    assert(res.status === 403, `Expected 403 for forged cross-origin POST, got HTTP ${res.status}`);
    assert((res.headers.get("x-content-type-options") ?? "").toLowerCase() === "nosniff", `API 403 missing nosniff`);
    assert((res.headers.get("cache-control") ?? "").toLowerCase().includes("no-store"), `API 403 missing Cache-Control: no-store`);
    return `HTTP 403 + nosniff + no-store verified`;
  });

  if (workersDevHost) {
    const safeShadow = assertSafeHost(workersDevHost, "--workers-dev");
    check("A9.3", `Shadow host ${safeShadow} disabled (workers_dev: false)`, () => {
      const res = httpRequest(`https://${safeShadow}/`, { method: "HEAD", allowFail: true });
      if (res.failed) {
        return `unreachable/disabled (${res.error.split("\n")[0]})`;
      }
      assert(res.status !== 200, `SHADOW SITE EXPOSED! https://${safeShadow}/ returned HTTP 200`);
      return `non-200 HTTP ${res.status} (disabled)`;
    });
  } else {
    skip("A9.3", "Shadow workers.dev disabled check", "pass --workers-dev=<name>.<acct>.workers.dev to verify");
  }
}

function runA10() {
  check("A10.1", `Cold GET https://${APEX}/work returns 200 SPA (no dist/work shadow 404)`, () => {
    const res = httpRequest(`https://${APEX}/work`, { includeBody: true });
    assert(res.status === 200, `Cold /work returned HTTP ${res.status}`);
    assert(res.body.includes("/projects/ow-cards/"), `/work HTML missing /projects/ow-cards/ link`);
    return `HTTP 200 + /projects/ow-cards/ link present`;
  });

  check("A10.2", `Brief page https://${APEX}/projects/ow-cards/ 200, indexable, dual same-tab CTAs`, () => {
    const res = httpRequest(`https://${APEX}/projects/ow-cards/`, { includeBody: true });
    assert(res.status === 200, `/projects/ow-cards/ returned HTTP ${res.status}`);
    const robots = (res.headers.get("x-robots-tag") ?? "").toLowerCase();
    assert(!robots.includes("noindex"), `/projects/ow-cards/ unexpectedly carries noindex`);
    assert(res.body.includes(`https://${OW_HOST}/?from=work`), `missing primary CTA link`);
    const hasReviewerCta =
      res.body.includes(`https://${OW_HOST}/honors/lab?from=work&preview=reviewer`) ||
      res.body.includes(`https://${OW_HOST}/honors/lab?from=work&amp;preview=reviewer`);
    assert(hasReviewerCta, `missing reviewer preview CTA link`);
    assert(!res.body.includes('target="_blank"'), `found forbidden target="_blank" in brief page`);
    return `HTTP 200, indexable, dual CTAs verified, 0 target="_blank"`;
  });

  check("A10.3", `Lab entry & live target URLs return HTTP 200`, () => {
    const labRes = httpRequest(`https://${APEX}/lab`, { includeBody: true });
    assert(labRes.status === 200 && labRes.body.includes(`https://${OW_HOST}/?from=lab`),
      `/lab missing HTTP 200 or https://${OW_HOST}/?from=lab link`);
    for (const url of [
      `https://${OW_HOST}/?from=work`,
      `https://${OW_HOST}/?from=lab`,
      `https://${OW_HOST}/honors/lab?from=work&preview=reviewer`,
    ]) {
      const targetRes = httpRequest(url, {
        method: "GET",
        includeBody: false,
        extraHeaders: ["Sec-Fetch-Mode: navigate", "Accept: text/html"],
      });
      assert(targetRes.status === 200, `Live link ${url} returned HTTP ${targetRes.status}`);
    }
    return `all 3 live OW entry URLs returned HTTP 200`;
  });
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Error: ${err.message}\n`);
    printHelp();
    process.exit(2);
  }

  if (opts.help || !opts.stage) {
    printHelp();
    process.exit(opts.help ? 0 : 2);
  }

  const VALID_STAGES = new Set(["pre", "cf-pre", "cutover", "post", "cert", "ow", "ah"]);
  const VALID_OPTS = new Set(["help", "stage", "netlify-app", "cf-ns", "workers-dev", "min-days"]);
  const stage = opts.stage.toLowerCase();

  // Fail-fast validation before ANY network requests
  let validatedNetlifyApp = null;
  let validatedCfNs = null;
  let validatedWorkersDev = null;
  let validatedMinDays = 60;
  try {
    for (const key of Object.keys(opts)) {
      if (!VALID_OPTS.has(key)) {
        throw new Error(`Unknown option: --${key}`);
      }
    }
    if (!VALID_STAGES.has(stage)) {
      throw new Error(`Unknown stage "${stage}". Valid stages: ${[...VALID_STAGES].join(", ")}`);
    }
    if (opts["netlify-app"] !== undefined) {
      validatedNetlifyApp = assertSafeHost(opts["netlify-app"], "--netlify-app");
      if (!validatedNetlifyApp.endsWith(".netlify.app") || validatedNetlifyApp === "netlify.app") {
        throw new Error(`--netlify-app must be a <sitename>.netlify.app subdomain, got "${validatedNetlifyApp}"`);
      }
    }
    if (opts["cf-ns"] !== undefined) {
      validatedCfNs = assertSafeHost(opts["cf-ns"], "--cf-ns");
    }
    if (opts["workers-dev"] !== undefined) {
      validatedWorkersDev = assertSafeHost(opts["workers-dev"], "--workers-dev");
    }
    if (opts["min-days"] !== undefined) {
      validatedMinDays = Number(opts["min-days"]);
      if (!Number.isFinite(validatedMinDays) || validatedMinDays < 1) {
        throw new Error(`Invalid --min-days="${opts["min-days"]}"`);
      }
    }
    if (stage === "cf-pre" && (!validatedCfNs || !validatedNetlifyApp)) {
      throw new Error("--stage=cf-pre requires both --cf-ns=<cf-ns1> and --netlify-app=<sitename>.netlify.app");
    }
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(2);
  }

  console.log(`=== Route B1 Infra Health Probe | stage=${stage} | ${new Date().toISOString()} ===`);

  try {
    switch (stage) {
      case "pre":
        runA1();
        if (validatedNetlifyApp) {
          runA2(validatedNetlifyApp);
        } else {
          skip("A2", `Simulate ${WWW} via <sitename>.netlify.app`, "pass --netlify-app=<sitename>.netlify.app once fetched from Netlify dashboard");
        }
        break;
      case "cf-pre":
        runA2(validatedNetlifyApp);
        runA3(validatedCfNs, validatedNetlifyApp);
        break;
      case "cutover":
        runA4(validatedCfNs);
        break;
      case "post":
        runA5();
        runA6();
        break;
      case "cert":
        runA7(validatedMinDays);
        break;
      case "ow":
        runA8AndA9(validatedWorkersDev);
        break;
      case "ah":
        runA10();
        break;
    }
  } catch (err) {
    failCount += 1;
    console.error(`[FAIL] Fatal stage error -> ${err.message}`);
  }

  console.log(`=== Summary: ${passCount} passed, ${failCount} failed, ${skipCount} skipped ===`);
  process.exit(failCount === 0 ? 0 : 1);
}

main();
