const IORedis = require("ioredis");

/**
 * Creates a configured IORedis client for BullMQ and SSE pub/sub.
 * Supports cloud Redis providers (e.g., Upstash) over TLS (`rediss://`).
 */
function createRedisConnection(extraOptions = {}) {
  const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
  const isTls = redisUrl.startsWith("rediss://");

  return new IORedis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    ...(isTls ? { tls: { rejectUnauthorized: false } } : {}),
    ...extraOptions,
  });
}

module.exports = { createRedisConnection };
