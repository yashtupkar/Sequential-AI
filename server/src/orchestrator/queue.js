const { Queue } = require("bullmq");
const { createRedisConnection } = require("../db/redis-connection");

const connection = createRedisConnection();

const researchQueue = new Queue("researchQueue", { connection });

const crypto = require("crypto");

/**
 * Enqueues the initial PLAN job.
 */
async function enqueuePlanJob(taskId, organizationId, query, mode = "STANDARD", taskSpec = null, responseFormat = "markdown") {
  await researchQueue.add(
    "PLAN",
    { taskId, organizationId, query, mode, taskSpec, responseFormat },
    { jobId: `plan-${taskId}` }
  );
}

/**
 * Enqueues a SEARCH job for a specific subquery.
 */
async function enqueueSearchJob(taskId, organizationId, mainQuery, subQuery, purpose, mode, taskSpec = null) {
  const hash = crypto.createHash("md5").update(subQuery).digest("hex");
  const jobId = `search-${taskId}-${hash}`;
  await researchQueue.add(
    "SEARCH",
    { taskId, organizationId, query: mainQuery, subQuery, purpose, mode, taskSpec },
    { jobId }
  );
}

/**
 * Enqueues a SCRAPE job for a specific URL.
 */
async function enqueueScrapeJob(taskId, organizationId, url, mainQuery, subQuery, purpose, mode, taskSpec = null) {
  const hash = crypto.createHash("md5").update(url).digest("hex");
  const jobId = `scrape-${taskId}-${hash}`;
  await researchQueue.add(
    "SCRAPE",
    { taskId, organizationId, url, query: mainQuery, subQuery, purpose, mode, taskSpec },
    { jobId }
  );
}

/**
 * Enqueues an EXTRACT job for scraped content.
 */
async function enqueueExtractJob(taskId, organizationId, url, content, mainQuery, subQuery, purpose, mode, taskSpec = null) {
  const hash = crypto.createHash("md5").update(url).digest("hex");
  const jobId = `extract-${taskId}-${hash}`;
  await researchQueue.add(
    "EXTRACT",
    { taskId, organizationId, url, content, query: mainQuery, subQuery, purpose, mode, taskSpec },
    { jobId }
  );
}

/**
 * Enqueues an EVALUATE job.
 */
async function enqueueEvaluateJob(taskId, organizationId, query, taskSpec = null, responseFormat = "markdown", iteration = 1) {
  const hash = crypto.createHash("md5").update(`eval-${iteration}`).digest("hex");
  await researchQueue.add(
    "EVALUATE",
    { taskId, organizationId, query, taskSpec, responseFormat, iteration },
    { jobId: `evaluate-${taskId}-${hash}` }
  );
}

/**
 * Enqueues the final SYNTHESIZE job.
 */
async function enqueueSynthesizeJob(taskId, organizationId, query, taskSpec = null, responseFormat = "markdown") {
  await researchQueue.add(
    "SYNTHESIZE",
    { taskId, organizationId, query, taskSpec, responseFormat },
    { jobId: `synthesize-${taskId}` }
  );
}

/**
 * Enqueues a VERIFY job for cross-source verification.
 */
async function enqueueVerifyJob(taskId, organizationId, query, claims, sources, mode = "STANDARD") {
  const hash = crypto.createHash("md5").update(`verify-${taskId}`).digest("hex");
  await researchQueue.add(
    "VERIFY",
    { taskId, organizationId, query, claims, sources, mode },
    { jobId: `verify-${taskId}-${hash}` }
  );
}

module.exports = {
  connection,
  researchQueue,
  enqueuePlanJob,
  enqueueSearchJob,
  enqueueScrapeJob,
  enqueueExtractJob,
  enqueueEvaluateJob,
  enqueueSynthesizeJob,
  enqueueVerifyJob,
};
