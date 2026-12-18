const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const { isPrivateIp, validateTargetUrl } = require("./ssrf.guard");
const { FetcherService } = require("./fetcher.service");
const {
  ExtractorService,
  evaluateJsonPath,
  extractCssSelectors,
} = require("./extractor.service");
const {
  computeContentHash,
  computeDiff,
  evaluateAlertRules,
} = require("./diff.service");
const { signWebhookPayload } = require("./webhook.signer");

test("SSRF Guard blocks private/loopback IPs and allows public IPs", async () => {
  assert.equal(isPrivateIp("127.0.0.1"), true);
  assert.equal(isPrivateIp("10.0.0.5"), true);
  assert.equal(isPrivateIp("192.168.1.1"), true);
  assert.equal(isPrivateIp("169.254.169.254"), true);
  assert.equal(isPrivateIp("::1"), true);
  assert.equal(isPrivateIp("8.8.8.8"), false);

  await assert.rejects(
    () => validateTargetUrl("http://127.0.0.1:5000/secret", { allowPrivate: false }),
    /blocked/i
  );
  await assert.rejects(
    () => validateTargetUrl("http://localhost/admin", { allowPrivate: false }),
    /blocked/i
  );
  await assert.rejects(
    () => validateTargetUrl("ftp://example.com/file", { allowPrivate: false }),
    /http and https/i
  );

  const valid = await validateTargetUrl("https://example.com/data", {
    allowPrivate: false,
    lookup: async () => [{ address: "93.184.216.34", family: 4 }],
  });
  assert.equal(valid.hostname, "example.com");
});

test("Extractor handles JSONPath, CSS Selectors, RSS, and mocked LLM Schema", async () => {
  const sampleJson = { data: { items: [{ price: 42.5, stock: "IN_STOCK" }] } };
  assert.equal(evaluateJsonPath(sampleJson, "$.data.items[0].price"), 42.5);

  const html = `<html><body><span class="price">$99.00</span><a class="buy" href="/checkout">Buy</a></body></html>`;
  const cssResult = extractCssSelectors(html, {
    selectors: { price: ".price", link: "a.buy@href" },
  });
  assert.deepEqual(cssResult, { price: "$99.00", link: "/checkout" });

  const rssXml = `<rss><channel><title>News</title><item><title>Release v2</title><link>https://example.com/v2</link></item></channel></rss>`;
  const extractor = new ExtractorService({
    openRouter: {
      run: async () => ({
        text: JSON.stringify({ price: 99, available: true }),
        usage: { total_tokens: 50 },
        cost: 0.0001,
      }),
    },
  });

  const rssExtracted = await extractor.extract(
    { body: rssXml, detectedType: "RSS_FEED" },
    { extractionMode: "JSONPATH", extractionConfig: { jsonPath: "$.items[0].title" } }
  );
  assert.equal(rssExtracted.data.value, "Release v2");

  const llmExtracted = await extractor.extract(
    { body: "Product costs $99 and is in stock", title: "Shop", detectedType: "WEBPAGE" },
    { extractionMode: "LLM_SCHEMA", extractionConfig: { prompt: "Extract price and available" } }
  );
  assert.deepEqual(llmExtracted.data, { price: 99, available: true });
  assert.equal(llmExtracted.tokensUsed, 50);
});

test("Diff & Alert Engine computes canonical hashes, nested diffs, and evaluates rules", () => {
  const h1 = computeContentHash({ b: 2, a: 1 });
  const h2 = computeContentHash({ a: 1, b: 2 });
  assert.equal(h1, h2);

  const diff = computeDiff(
    { price: 120, meta: { stock: true } },
    { price: 85, meta: { stock: true }, badge: "SALE" }
  );
  assert.equal(diff.hasChanges, true);
  assert.deepEqual(diff.changed, { price: { from: 120, to: 85 } });
  assert.deepEqual(diff.added, { badge: "SALE" });

  const matched = evaluateAlertRules(
    [
      { field: "price", op: "lt", value: 100 },
      { field: "badge", op: "contains", value: "sale" },
    ],
    { price: 85, badge: "SALE" },
    diff,
    false
  );
  assert.equal(matched.length, 2);
});

test("Fetcher + Extractor + Diff end-to-end with ETag 304 and live payload mutation", async () => {
  let currentEtag = '"v1"';
  let currentPayload = { status: "operational", latencyMs: 18 };

  const mockFetch = async (_url, opts = {}) => {
    if (opts.headers?.["If-None-Match"] === currentEtag) {
      return {
        status: 304,
        ok: false,
        headers: new Map([["etag", currentEtag]]),
        text: async () => "",
      };
    }
    return {
      status: 200,
      ok: true,
      headers: new Map([
        ["content-type", "application/json"],
        ["etag", currentEtag],
      ]),
      text: async () => JSON.stringify(currentPayload),
    };
  };

  const fetcher = new FetcherService({ fetch: mockFetch });
  const extractor = new ExtractorService({ openRouter: { run: async () => ({}) } });

  const monitor = {
    url: "https://api.example.com/health",
    targetType: "AUTO",
    extractionMode: "JSONPATH",
    extractionConfig: { paths: { status: "$.status", latency: "$.latencyMs" } },
    lastEtag: null,
  };

  // 1. Initial fetch
  const fetch1 = await fetcher.fetchTarget(monitor, { ssrfOptions: { allowPrivate: true } });
  assert.equal(fetch1.notModified, false);
  assert.equal(fetch1.detectedType, "JSON_API");
  const ext1 = await extractor.extract(fetch1, monitor);
  assert.deepEqual(ext1.data, { status: "operational", latency: 18 });

  // 2. Conditional 304 fetch
  monitor.lastEtag = fetch1.etag;
  const fetch2 = await fetcher.fetchTarget(monitor, { ssrfOptions: { allowPrivate: true } });
  assert.equal(fetch2.notModified, true);
  assert.equal(fetch2.httpStatus, 304);

  // 3. Mutated payload + diff
  currentEtag = '"v2"';
  currentPayload = { status: "degraded", latencyMs: 250 };
  const fetch3 = await fetcher.fetchTarget(monitor, { ssrfOptions: { allowPrivate: true } });
  const ext3 = await extractor.extract(fetch3, monitor);
  const diff = computeDiff(ext1.data, ext3.data);
  assert.equal(diff.hasChanges, true);
  assert.deepEqual(diff.changed, {
    status: { from: "operational", to: "degraded" },
    latency: { from: 18, to: 250 },
  });

  // 4. HMAC webhook signature check
  const sig = signWebhookPayload("my-secret", 1700000000, JSON.stringify(diff));
  assert.match(sig, /^t=1700000000,v1=[a-f0-9]{64}$/);
});
