const cheerio = require("cheerio");
const Ajv = require("ajv");

const ajv = new Ajv({ allErrors: true });
const MAX_LLM_INPUT_CHARS = 16_000;

class ExtractorService {
  constructor(options = {}) {
    if (options.openRouter) {
      this.openRouter = options.openRouter;
    } else {
      const { OpenRouterWorker } = require("../../workers/openrouter.worker");
      this.openRouter = new OpenRouterWorker({ cacheEnabled: false });
    }
  }

  /**
   * Extracts structured data or normalized text from fetched target content.
   * @returns {Promise<{ data: any, rawExcerpt: string, cost: number, tokensUsed: number }>}
   */
  async extract(fetched, monitor) {
    const mode = monitor.extractionMode || "LLM_SCHEMA";
    const config = monitor.extractionConfig || {};
    const body = fetched.body || "";

    if (mode === "FULL_TEXT") {
      const normalized = normalizeWhitespace(body);
      return {
        data: { text: normalized, title: fetched.title || null },
        rawExcerpt: normalized.slice(0, 500),
        cost: 0,
        tokensUsed: 0,
      };
    }

    if (mode === "JSONPATH") {
      const parsed = parseSourceForJsonPath(body, fetched.detectedType);
      const data = extractJsonPaths(parsed, config);
      return {
        data,
        rawExcerpt: JSON.stringify(data).slice(0, 500),
        cost: 0,
        tokensUsed: 0,
      };
    }

    if (mode === "CSS_SELECTOR") {
      const data = extractCssSelectors(body, config);
      return {
        data,
        rawExcerpt: JSON.stringify(data).slice(0, 500),
        cost: 0,
        tokensUsed: 0,
      };
    }

    if (mode === "LLM_SCHEMA") {
      return await this.extractWithLlm(body, fetched.title, config);
    }

    throw new Error(`Unsupported extractionMode: ${mode}`);
  }

  async extractWithLlm(body, title, config = {}) {
    const truncated = body.slice(0, MAX_LLM_INPUT_CHARS);
    const prompt =
      config.prompt ||
      "Extract the key monitored data points from this content as clean JSON.";
    const schemaHint = config.schema
      ? `\nTarget JSON Schema:\n${JSON.stringify(config.schema, null, 2)}`
      : "";

    const systemPrompt =
      "You are a precision data extraction engine for a URL monitoring system. " +
      "Return ONLY valid JSON matching the user's request and schema. Do not wrap in markdown fences. " +
      "If a field is missing, set it to null.";

    const userPrompt = `Page Title: ${title || "N/A"}\nInstruction: ${prompt}${schemaHint}\n\nContent:\n${truncated}`;

    const result = await this.openRouter.run({
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      responseFormat: { type: "json_object" },
      temperature: 0,
    });

    const rawText = result.text || result.content || "{}";
    let parsed;
    try {
      parsed = JSON.parse(stripCodeFences(rawText));
    } catch {
      parsed = { raw: rawText };
    }

    if (config.schema && typeof config.schema === "object") {
      try {
        const validate = ajv.compile(config.schema);
        if (!validate(parsed)) {
          parsed._schemaWarnings = validate.errors?.map((e) => `${e.instancePath} ${e.message}`);
        }
      } catch {
        // Ignore invalid user-supplied JSON schema definitions
      }
    }

    const tokensUsed = result.usage?.total_tokens || result.usage?.total || 0;
    const cost = Number(result.cost || 0);

    return {
      data: parsed,
      rawExcerpt: JSON.stringify(parsed).slice(0, 500),
      cost,
      tokensUsed,
    };
  }
}

function normalizeWhitespace(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function stripCodeFences(str) {
  return String(str || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function parseSourceForJsonPath(body, detectedType) {
  if (detectedType === "RSS_FEED") {
    const $ = cheerio.load(body, { xmlMode: true });
    const items = [];
    $("item, entry").each((_, el) => {
      const node = $(el);
      items.push({
        title: node.find("title").first().text().trim(),
        link:
          node.find("link").first().attr("href") ||
          node.find("link").first().text().trim(),
        pubDate:
          node.find("pubDate").first().text().trim() ||
          node.find("updated").first().text().trim(),
        summary:
          node.find("description").first().text().trim() ||
          node.find("summary").first().text().trim(),
      });
    });
    return {
      title: $("channel > title, feed > title").first().text().trim(),
      items,
    };
  }

  return JSON.parse(body);
}

/**
 * Evaluates a simple JSONPath expression (e.g. "$.data.items[0].price" or "data.price").
 */
function evaluateJsonPath(obj, pathStr) {
  if (!pathStr || pathStr === "$") return obj;
  const normalized = pathStr
    .replace(/^\$\.?/, "")
    .replace(/\[(\d+)\]/g, ".$1")
    .replace(/\[['"]([^'"]+)['"]\]/g, ".$1");

  const parts = normalized.split(".").filter(Boolean);
  let curr = obj;
  for (const part of parts) {
    if (curr == null) return undefined;
    curr = curr[part];
  }
  return curr;
}

function extractJsonPaths(obj, config = {}) {
  if (config.paths && typeof config.paths === "object") {
    const out = {};
    for (const [key, pathExpr] of Object.entries(config.paths)) {
      out[key] = evaluateJsonPath(obj, pathExpr);
    }
    return out;
  }
  if (config.jsonPath) {
    return { value: evaluateJsonPath(obj, config.jsonPath) };
  }
  return obj;
}

/**
 * Extracts CSS selectors from HTML. Supports `@attr` suffix (e.g. `a.buy@href`).
 */
function extractCssSelectors(html, config = {}) {
  const $ = cheerio.load(html || "");

  const evalSingle = (expr) => {
    const [selector, attr] = String(expr).split("@");
    const el = $(selector.trim()).first();
    if (!el.length) return null;
    return attr ? el.attr(attr.trim()) ?? null : normalizeWhitespace(el.text());
  };

  if (config.selectors && typeof config.selectors === "object") {
    const out = {};
    for (const [key, expr] of Object.entries(config.selectors)) {
      out[key] = evalSingle(expr);
    }
    return out;
  }

  if (config.selector) {
    return { value: evalSingle(config.selector) };
  }

  return { text: normalizeWhitespace($("body").text() || $.text()) };
}

module.exports = {
  ExtractorService,
  evaluateJsonPath,
  extractJsonPaths,
  extractCssSelectors,
};
