const { validateTargetUrl } = require("./ssrf.guard");

const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB safety cap

class FetcherService {
  constructor(options = {}) {
    this.fetch = options.fetch || globalThis.fetch;
    this._scraper = options.scraper || null;
  }

  get scraper() {
    if (!this._scraper) {
      const { ScraperWorker } = require("../../workers/scraper.worker");
      this._scraper = new ScraperWorker({ fetch: this.fetch });
    }
    return this._scraper;
  }

  /**
   * Fetches target URL with conditional caching (ETag / Last-Modified) and
   * target-type routing (JSON_API, RSS_FEED, WEBPAGE, AUTO).
   */
  async fetchTarget(monitor, options = {}) {
    const parsedUrl = await validateTargetUrl(monitor.url, options.ssrfOptions);
    const requestConfig = monitor.requestConfig || {};
    const timeoutMs = Number(requestConfig.timeoutMs) || DEFAULT_TIMEOUT_MS;
    const method = (requestConfig.method || "GET").toUpperCase();

    // If WEBPAGE with LLM_SCHEMA or FULL_TEXT (and no custom POST/auth headers),
    // prefer ScraperWorker (Jina Reader) unless direct HTML is needed for CSS_SELECTOR.
    const needsRawHtml = monitor.extractionMode === "CSS_SELECTOR";
    const hasCustomRequest =
      method !== "GET" ||
      (requestConfig.headers && Object.keys(requestConfig.headers).length > 0);

    if (
      monitor.targetType === "WEBPAGE" &&
      !needsRawHtml &&
      !hasCustomRequest &&
      !monitor.lastEtag &&
      !monitor.lastModified
    ) {
      const scraped = await this.scraper.run({ url: parsedUrl.toString() });
      return {
        notModified: false,
        httpStatus: 200,
        contentType: "text/markdown",
        detectedType: "WEBPAGE",
        body: scraped.content || "",
        title: scraped.title,
        etag: null,
        lastModified: null,
      };
    }

    const headers = {
      "User-Agent": "Sequential-Monitor/1.0 (+https://sequential.dev)",
      Accept:
        monitor.targetType === "JSON_API"
          ? "application/json, text/plain;q=0.9, */*;q=0.8"
          : "text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.9,*/*;q=0.8",
      ...(requestConfig.headers || {}),
    };

    if (monitor.lastEtag && !headers["If-None-Match"]) {
      headers["If-None-Match"] = monitor.lastEtag;
    }
    if (monitor.lastModified && !headers["If-Modified-Since"]) {
      headers["If-Modified-Since"] = monitor.lastModified;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response;
    try {
      response = await this.fetch(parsedUrl.toString(), {
        method,
        headers,
        body:
          method !== "GET" && method !== "HEAD" && requestConfig.body
            ? typeof requestConfig.body === "string"
              ? requestConfig.body
              : JSON.stringify(requestConfig.body)
            : undefined,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 304) {
      return {
        notModified: true,
        httpStatus: 304,
        etag: response.headers.get("etag") || monitor.lastEtag,
        lastModified:
          response.headers.get("last-modified") || monitor.lastModified,
      };
    }

    if (!response.ok) {
      const err = new Error(`Target returned HTTP ${response.status}`);
      err.status = response.status;
      err.code = "TARGET_HTTP_ERROR";
      throw err;
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    const text = await readLimitedText(response, MAX_BODY_BYTES);
    const detectedType = detectTargetType(monitor.targetType, contentType, text);

    // If AUTO detected an HTML webpage and we don't need raw HTML for CSS_SELECTOR,
    // use Jina Reader to turn messy HTML into clean Markdown for LLM/FULL_TEXT.
    if (
      monitor.targetType === "AUTO" &&
      detectedType === "WEBPAGE" &&
      !needsRawHtml &&
      !hasCustomRequest
    ) {
      try {
        const scraped = await this.scraper.run({ url: parsedUrl.toString() });
        if (scraped.content) {
          return {
            notModified: false,
            httpStatus: response.status,
            contentType: "text/markdown",
            detectedType: "WEBPAGE",
            body: scraped.content,
            title: scraped.title,
            etag: response.headers.get("etag"),
            lastModified: response.headers.get("last-modified"),
          };
        }
      } catch {
        // Fallback to direct HTML text if Jina Reader is unavailable
      }
    }

    return {
      notModified: false,
      httpStatus: response.status,
      contentType,
      detectedType,
      body: text,
      title: null,
      etag: response.headers.get("etag"),
      lastModified: response.headers.get("last-modified"),
    };
  }
}

async function readLimitedText(response, maxBytes) {
  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    return text.slice(0, maxBytes);
  }
  return text;
}

function detectTargetType(configuredType, contentType, body) {
  if (configuredType && configuredType !== "AUTO") {
    return configuredType;
  }
  if (contentType.includes("application/json") || contentType.includes("+json")) {
    return "JSON_API";
  }
  if (
    contentType.includes("application/rss+xml") ||
    contentType.includes("application/atom+xml") ||
    contentType.includes("xml")
  ) {
    return "RSS_FEED";
  }
  const trimmed = (body || "").trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      JSON.parse(trimmed);
      return "JSON_API";
    } catch {
      // not valid JSON
    }
  }
  if (trimmed.startsWith("<rss") || trimmed.startsWith("<feed") || trimmed.includes("<rss")) {
    return "RSS_FEED";
  }
  return "WEBPAGE";
}

module.exports = { FetcherService, detectTargetType };
