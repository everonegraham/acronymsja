import fs from "node:fs";

const CONCURRENCY = 8;
const TIMEOUT_MS = 10_000;
const HEAD_RETRY_STATUSES = new Set([400, 403, 405, 501]);

const REQUEST_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

function isTimeoutError(err) {
  if (!(err instanceof Error)) return false;
  if (err.name === "TimeoutError" || err.name === "AbortError") return true;
  const cause = err.cause && typeof err.cause === "object" ? err.cause : null;
  if (cause && "name" in cause && (cause.name === "TimeoutError" || cause.name === "AbortError")) {
    return true;
  }
  const code = cause && "code" in cause ? String(cause.code) : "code" in err ? String(err.code) : "";
  return /TIMEOUT/i.test(code);
}

function formatError(err) {
  if (!(err instanceof Error)) return String(err);
  const cause = err.cause && typeof err.cause === "object" ? err.cause : null;
  const code =
    cause && "code" in cause && cause.code
      ? String(cause.code)
      : "code" in err && err.code
        ? String(err.code)
        : null;
  const causeMessage =
    cause && "message" in cause && cause.message ? String(cause.message) : null;

  if (code && causeMessage) return `${code}: ${causeMessage}`;
  if (code) return `${code}: ${err.message}`;
  if (causeMessage) return `${err.message} (${causeMessage})`;
  return `${err.name}: ${err.message}`;
}

const WARN_STATUSES = new Set([403, 429, 503, 520, 521, 522, 523, 524]);
const WARN_ERROR_CODES = new Set([
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "CERT_HAS_EXPIRED",
  "UND_ERR_SOCKET",
  "ECONNRESET",
]);

function getErrorCode(err) {
  if (!(err instanceof Error)) return null;
  const cause = err.cause && typeof err.cause === "object" ? err.cause : null;
  if (cause && "code" in cause && cause.code) return String(cause.code);
  if ("code" in err && err.code) return String(err.code);
  return null;
}

function classifyStatus(status) {
  if (status >= 200 && status < 400) {
    return { level: "ok", reason: `HTTP ${status}` };
  }
  if (WARN_STATUSES.has(status)) {
    return { level: "warn", reason: `HTTP ${status}` };
  }
  return { level: "broken", reason: `HTTP ${status}` };
}

async function fetchStatus(url, method) {
  const response = await fetch(url, {
    method,
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: REQUEST_HEADERS,
  });
  await response.body?.cancel().catch(() => {});
  return response.status;
}

async function checkUrl(url) {
  try {
    const headStatus = await fetchStatus(url, "HEAD");
    if (!HEAD_RETRY_STATUSES.has(headStatus)) {
      return classifyStatus(headStatus);
    }
  } catch {
    // Fall through to GET retry.
  }

  try {
    const getStatus = await fetchStatus(url, "GET");
    return classifyStatus(getStatus);
  } catch (err) {
    if (isTimeoutError(err)) {
      return { level: "warn", reason: `Timeout (${TIMEOUT_MS / 1000}s)` };
    }
    const code = getErrorCode(err);
    if (code && WARN_ERROR_CODES.has(code)) {
      return { level: "warn", reason: formatError(err) };
    }
    return { level: "broken", reason: formatError(err) };
  }
}

async function run() {
  const strict = process.argv.includes("--strict");
  const dataPath = new URL("../app/lib/acronyms.json", import.meta.url);
  const entries = JSON.parse(fs.readFileSync(dataPath, "utf8"));
  const targets = entries.filter(
    (entry) => typeof entry.website === "string" && entry.website.length > 0,
  );

  const urlCache = new Map();
  const getCachedResult = (url) => {
    if (!urlCache.has(url)) {
      urlCache.set(url, checkUrl(url));
    }
    return urlCache.get(url);
  };

  const results = new Array(targets.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= targets.length) break;

      const entry = targets[index];
      const outcome = await getCachedResult(entry.website);
      results[index] = {
        acronym: entry.acronym,
        id: entry.id,
        url: entry.website,
        ...outcome,
      };
    }
  }

  const workerCount = Math.min(CONCURRENCY, targets.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const ok = results.filter((r) => r.level === "ok");
  const warnings = results.filter((r) => r.level === "warn");
  const broken = results.filter((r) => r.level === "broken");

  console.log(
    `Checked ${results.length} URLs: ${ok.length} ok, ${warnings.length} warnings (bot-blocked/transient/TLS-chain), ${broken.length} broken`,
  );

  if (warnings.length > 0) {
    console.log("\nWarnings:");
    for (const item of warnings) {
      console.log(`  [${item.acronym}] ${item.url} -> ${item.reason}`);
    }
  }

  if (broken.length > 0) {
    console.log("\nBroken:");
    for (const item of broken) {
      console.log(`  [${item.acronym}] ${item.url} -> ${item.reason}`);
    }
  }

  if (strict && broken.length > 0) {
    process.exitCode = 1;
  }
}

await run();
