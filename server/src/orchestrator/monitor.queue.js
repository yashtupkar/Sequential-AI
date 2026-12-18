const { Queue } = require("bullmq");
const { createRedisConnection } = require("../db/redis-connection");

const connection = createRedisConnection();

const monitorQueue = new Queue("monitorQueue", {
  connection,
  defaultJobOptions: {
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 500 },
  },
});

const webhookQueue = new Queue("webhookQueue", {
  connection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: "exponential", delay: 3000 },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 500 },
  },
});

const DEFAULT_CONTINUOUS_INTERVAL_MS = 15_000;
const DEFAULT_SCHEDULED_INTERVAL_MS = 300_000;

/**
 * Registers or updates a BullMQ schedule / continuous job for a monitor.
 */
async function scheduleMonitor(monitor) {
  if (!monitor || monitor.status !== "ACTIVE") return;

  if (monitor.mode === "SCHEDULED") {
    const repeatOpts = monitor.cronExpression
      ? { pattern: monitor.cronExpression, tz: monitor.timezone || "UTC" }
      : { every: Math.max(10_000, monitor.intervalMs || DEFAULT_SCHEDULED_INTERVAL_MS) };

    await monitorQueue.upsertJobScheduler(
      `sched-${monitor.id}`,
      repeatOpts,
      {
        name: "RUN_MONITOR",
        data: { monitorId: monitor.id, trigger: "scheduled" },
      }
    );
  } else if (monitor.mode === "CONTINUOUS") {
    // Remove any leftover scheduled job if mode switched
    await unscheduleMonitor(monitor.id).catch(() => {});
    const delayMs = Math.max(
      5_000,
      monitor.currentBackoffMs || monitor.intervalMs || DEFAULT_CONTINUOUS_INTERVAL_MS
    );
    await enqueueContinuousNext(monitor.id, delayMs);
  }
}

/**
 * Removes any scheduled or delayed jobs for a monitor.
 */
async function unscheduleMonitor(monitorId) {
  try {
    await monitorQueue.removeJobScheduler(`sched-${monitorId}`);
  } catch {
    // Ignore if scheduler doesn't exist
  }
  try {
    const delayedJob = await monitorQueue.getJob(`cont-${monitorId}`);
    if (delayedJob) {
      await delayedJob.remove();
    }
  } catch {
    // Ignore if job is active or missing
  }
}

/**
 * Enqueues an immediate on-demand run.
 */
async function enqueueImmediateRun(monitorId, trigger = "manual") {
  const jobId = `manual-${monitorId}-${Date.now()}`;
  await monitorQueue.add(
    "RUN_MONITOR",
    { monitorId, trigger },
    { jobId, priority: 1 }
  );
  return jobId;
}

/**
 * Schedules the next continuous polling run with a delay.
 */
async function enqueueContinuousNext(monitorId, delayMs) {
  const safeDelay = Math.max(5_000, Number(delayMs) || DEFAULT_CONTINUOUS_INTERVAL_MS);
  await monitorQueue.add(
    "RUN_MONITOR",
    { monitorId, trigger: "continuous" },
    {
      jobId: `cont-${monitorId}-${Date.now()}`,
      delay: safeDelay,
    }
  );
}

/**
 * Enqueues an outbound webhook delivery job.
 */
async function enqueueWebhookDelivery({
  monitorId,
  organizationId,
  webhookUrl,
  webhookSecret,
  eventType,
  payload,
}) {
  await webhookQueue.add("DELIVER_WEBHOOK", {
    monitorId,
    organizationId,
    webhookUrl,
    webhookSecret,
    eventType,
    payload,
  });
}

module.exports = {
  connection,
  monitorQueue,
  webhookQueue,
  scheduleMonitor,
  unscheduleMonitor,
  enqueueImmediateRun,
  enqueueContinuousNext,
  enqueueWebhookDelivery,
};
