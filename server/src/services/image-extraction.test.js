const test = require("node:test");
const assert = require("node:assert/strict");
const { extractRelevantImages } = require("./image-extraction.service");

test("extractRelevantImages filters icons/pixels and ranks query-aligned images", () => {
  const scrapeRuns = [
    {
      input: { url: "https://example.com/agentic-ai" },
      output: {
        url: "https://example.com/agentic-ai",
        content: `
          ![favicon](https://example.com/favicon.ico)
          ![pixel](https://tracker.doubleclick.net/1x1.png)
          ![Agentic AI Hub-and-Spoke Architecture Diagram](https://example.com/images/agentic-hub-spoke.png)
          Here is the enterprise agentic AI architecture using MCP and A2A protocols.
          ![Unrelated Cookie Banner](https://example.com/banner.jpg)
        `,
      },
    },
  ];

  const images = extractRelevantImages(
    scrapeRuns,
    "Enterprise agentic AI architecture trends 2026",
    4
  );

  assert.equal(images.length, 2);
  assert.equal(images[0].url, "https://example.com/images/agentic-hub-spoke.png");
  assert.equal(images[0].alt, "Agentic AI Hub-and-Spoke Architecture Diagram");
});
