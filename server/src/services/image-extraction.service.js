const IGNORED_URL_PATTERNS = [
  /favicon/i,
  /\.svg(\?|$)/i,
  /\.ico(\?|$)/i,
  /1x1/i,
  /pixel/i,
  /spacer/i,
  /tracking/i,
  /analytics/i,
  /badge/i,
  /sprite/i,
  /avatar/i,
  /emoji/i,
  /icon[-_]/i,
  /logo[-_]/i,
  /doubleclick\.net/i,
  /gravatar\.com/i,
  /data:image\//i,
];

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "about",
  "what", "when", "where", "which", "how", "are", "was", "were", "have",
  "has", "had", "not", "but", "can", "will", "just", "more", "most",
  "best", "top", "recent", "trends", "in", "on", "of", "to", "a", "an",
]);

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

/**
 * Extracts Markdown images `![alt](url)` from scraped content,
 * filters out icons/tracking pixels/SVGs, and ranks by query alignment.
 */
function extractRelevantImages(scrapeRuns = [], mainQuery = "", maxImages = 6) {
  const queryTokens = new Set(tokenize(mainQuery));
  const candidates = [];
  const seenUrls = new Set();

  const imgRegex = /!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g;

  for (const run of scrapeRuns) {
    const content = run?.output?.content || run?.content || "";
    const sourceUrl = run?.output?.url || run?.input?.url || run?.url || "";
    if (!content) continue;

    let match;
    while ((match = imgRegex.exec(content)) !== null) {
      const alt = (match[1] || "").trim();
      const url = (match[2] || "").trim();

      if (!url || seenUrls.has(url)) continue;
      if (IGNORED_URL_PATTERNS.some((re) => re.test(url))) continue;
      if (/^(icon|logo|avatar|badge)$/i.test(alt)) continue;

      seenUrls.add(url);

      // Score alignment using alt text + nearby context
      const start = Math.max(0, match.index - 160);
      const end = Math.min(content.length, match.index + match[0].length + 160);
      const context = content.slice(start, end);
      const tokens = tokenize(`${alt} ${context} ${url}`);

      let overlap = 0;
      for (const t of tokens) {
        if (queryTokens.has(t)) overlap += 1;
      }

      // Require meaningful alt text or query overlap
      const altBonus = alt.length >= 8 ? 1 : 0;
      const score = overlap * 2 + altBonus;

      if (overlap > 0 || alt.length >= 12) {
        let domain = "";
        try {
          domain = new URL(sourceUrl || url).hostname.replace(/^www\./, "");
        } catch {
          domain = "";
        }
        candidates.push({
          url,
          alt: alt || "Reference visual",
          sourceUrl,
          domain,
          score,
        });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  // Enforce domain diversity (max 2 per domain) so multiple sources contribute visuals
  const selected = [];
  const domainCounts = {};
  for (const c of candidates) {
    if (selected.length >= maxImages) break;
    const d = c.domain || "unknown";
    if ((domainCounts[d] || 0) < 2) {
      selected.push({ url: c.url, alt: c.alt, sourceUrl: c.sourceUrl });
      domainCounts[d] = (domainCounts[d] || 0) + 1;
    }
  }
  return selected;
}

module.exports = {
  extractRelevantImages,
};
