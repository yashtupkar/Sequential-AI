const { Worker } = require("bullmq");
const prisma = require("../db/db-connection");
const eventBus = require("../sse/eventBus");
const billingService = require("../services/billing.service");
const { FetcherService } = require("../services/monitor/fetcher.service");
const { ExtractorService } = require("../services/monitor/extractor.service");
const {
  computeContentHash,
  computeDiff,
  evaluateAlertRules,
} = require("../services/monitor/diff.service");
const {
  connection,
  enqueueContinuousNext,
  enqueueWebhookDelivery,
  scheduleMonitor,
} = require("./monitor.queue");

const DEFAULT_MAX_CONSECUTIVE_FAILURES = 5;
const DEFAULT_CONTINUOUS_INTERVAL_MS = 15_000;

const defaultFetcher = new FetcherService();
const defaultExtractor = new ExtractorService();

/**
 * Persists a MonitorEvent with an incrementing sequence and broadcasts it
 * over Redis Pub/Sub to both single-monitor and org-wide SSE streams.
 */
async function emitMonitorEvent(monitor, type, payload) {
  const last = await prisma.monitorEvent.findFirst({
    where: { monitorId: monitor.id },
    orderBy: { sequence: "desc" },
    select: { sequence: true },
  });
  const sequence = (last?.sequence || 0) + 1;

  const eventRecord = await prisma.monitorEvent.create({
    data: {
      monitorId: monitor.id,
      sequence,
      type,
      payload,
    },
  });

  const wireEvent = {
    id: eventRecord.id,
    sequence,
    type,
    monitorId: monitor.id,
    monitorName: monitor.name,
    url: monitor.url,
    timestamp: eventRecord.createdAt.toISOString(),
    payload,
  };

  await Promise.allSettled([
    eventBus.publishChannel(`monitor-events:${monitor.id}`, wireEvent),
    eventBus.publishChannel(`org-monitors:${monitor.organizationId}`, wireEvent),
  ]);

  return wireEvent;
}

/**
 * Computes adaptive backoff for continuous monitors when nothing changes.
 */
function computeNextContinuousDelay(monitor, changed) {
  const base = Math.max(5_000, monitor.intervalMs || DEFAULT_CONTINUOUS_INTERVAL_MS);
  if (changed) {
    return base;
  }
  const unchangedCount = (monitor.consecutiveUnchanged || 0) + 1;
  if (unchangedCount < 3) {
    return base;
  }
  const maxCap = Math.max(base, monitor.maxIntervalMs || base * 8);
  const factor = Math.min(8, Math.pow(2, unchangedCount - 2));
  return Math.min(maxCap, Math.round(base * factor));
}

/**
 * Core execution pipeline for a single monitor run.
 * Exported separately so it can be invoked by BullMQ or integration tests.
 */
async function executeMonitorRun(monitorId, options = {}) {
  const fetcher = options.fetcher || defaultFetcher;
  const extractor = options.extractor || defaultExtractor;
  const skipReschedule = Boolean(options.skipReschedule);
  const startedAt = new Date();

  const monitor = await prisma.monitor.findUnique({
    where: { id: monitorId },
  });

  if (!monitor || monitor.status !== "ACTIVE" || monitor.deletedAt) {
    return { skipped: true, reason: "Monitor not active" };
  }

  // Acquire short-lived Redis lock to prevent overlapping runs of the same monitor
  const lockKey = `lock:monitor:${monitorId}`;
  const acquired = options.skipLock
    ? "OK"
    : await connection.set(lockKey, "1", "EX", 120, "NX");

  if (!acquired) {
    return { skipped: true, reason: "Already running" };
  }

  let runRecord = null;
  try {
    // Credit guardrail for LLM extraction
    if (monitor.extractionMode === "LLM_SCHEMA") {
      const bal = await billingService.checkBalance(monitor.organizationId, 0.005);
      if (!bal.hasSufficientBalance) {
        await prisma.monitor.update({
          where: { id: monitor.id },
          data: {
            status: "PAUSED_NO_CREDITS",
            lastError: "Paused due to insufficient credits for LLM extraction.",
          },
        });
        await emitMonitorEvent(monitor, "monitor.paused", {
          reason: "INSUFFICIENT_CREDITS",
        });
        return { skipped: true, reason: "Insufficient credits" };
      }
    }

    runRecord = await prisma.monitorRun.create({
      data: {
        monitorId: monitor.id,
        status: "RUNNING",
        startedAt,
      },
    });

    const fetched = await fetcher.fetchTarget(monitor, options.fetchOptions);

    // 1. Handle HTTP 304 Not Modified (zero extraction / LLM cost)
    if (fetched.notModified) {
      const completedAt = new Date();
      const durationMs = completedAt.getTime() - startedAt.getTime();
      const nextDelay =
        monitor.mode === "CONTINUOUS"
          ? computeNextContinuousDelay(monitor, false)
          : null;

      await prisma.monitorRun.update({
        where: { id: runRecord.id },
        data: {
          status: "SKIPPED_304",
          httpStatus: 304,
          durationMs,
          completedAt,
        },
      });

      await prisma.monitor.update({
        where: { id: monitor.id },
        data: {
          lastRunAt: completedAt,
          nextRunAt: nextDelay ? new Date(completedAt.getTime() + nextDelay) : null,
          consecutiveFailures: 0,
          consecutiveUnchanged: { increment: 1 },
          currentBackoffMs: nextDelay,
          lastError: null,
        },
      });

      if (monitor.mode === "CONTINUOUS" && !skipReschedule) {
        await enqueueContinuousNext(monitor.id, nextDelay);
      }

      return { status: "SKIPPED_304", durationMs };
    }

    // 2. Extract data
    const extracted = await extractor.extract(fetched, monitor);
    const contentHash = computeContentHash(extracted.data);

    // Load previous snapshot for diffing
    const prevSnapshot = await prisma.monitorSnapshot.findFirst({
      where: { monitorId: monitor.id },
      orderBy: { createdAt: "desc" },
    });

    const isInitialRun = !prevSnapshot;
    const hashChanged = isInitialRun || prevSnapshot.contentHash !== contentHash;
    const diff = isInitialRun
      ? { hasChanges: false, added: {}, removed: {}, changed: {} }
      : computeDiff(prevSnapshot.data, extracted.data);

    const matchedRules = evaluateAlertRules(
      monitor.alertRules,
      extracted.data,
      diff,
      isInitialRun
    );

    const hasAlert = matchedRules.length > 0;
    const runStatus = hasAlert
      ? "ALERT_TRIGGERED"
      : hashChanged && !isInitialRun
        ? "CHANGED"
        : "UNCHANGED";

    // Only persist a new snapshot if it's the initial run or data changed
    let snapshotId = prevSnapshot?.id || null;
    if (isInitialRun || hashChanged) {
      const snap = await prisma.monitorSnapshot.create({
        data: {
          monitorId: monitor.id,
          contentHash,
          rawExcerpt: extracted.rawExcerpt,
          data: extracted.data,
          httpStatus: fetched.httpStatus,
          etag: fetched.etag || null,
        },
      });
      snapshotId = snap.id;
    }

    const completedAt = new Date();
    const durationMs = completedAt.getTime() - startedAt.getTime();
    const nextDelay =
      monitor.mode === "CONTINUOUS"
        ? computeNextContinuousDelay(monitor, hashChanged && !isInitialRun)
        : null;

    await prisma.monitorRun.update({
      where: { id: runRecord.id },
      data: {
        status: runStatus,
        snapshotId,
        httpStatus: fetched.httpStatus,
        durationMs,
        cost: extracted.cost || 0,
        tokensUsed: extracted.tokensUsed || 0,
        diff: diff.hasChanges ? diff : null,
        matchedRules: hasAlert ? matchedRules : null,
        completedAt,
      },
    });

    await prisma.monitor.update({
      where: { id: monitor.id },
      data: {
        lastRunAt: completedAt,
        nextRunAt: nextDelay ? new Date(completedAt.getTime() + nextDelay) : null,
        lastChangedAt:
          hashChanged && !isInitialRun ? completedAt : monitor.lastChangedAt,
        lastHash: contentHash,
        lastEtag: fetched.etag || monitor.lastEtag,
        lastModified: fetched.lastModified || monitor.lastModified,
        consecutiveFailures: 0,
        consecutiveUnchanged:
          hashChanged && !isInitialRun ? 0 : { increment: 1 },
        currentBackoffMs: nextDelay,
        lastError: null,
      },
    });

    // Deduct LLM cost if applicable
    if (extracted.cost > 0) {
      await billingService
        .deductCredits(monitor.organizationId, extracted.cost, {
          description: `Monitor LLM extraction (${monitor.name})`,
        })
        .catch((err) => console.error("[Monitor] Billing deduct error:", err.message));
    }

    // 3. Real-Time Event & Webhook Delivery
    if (runStatus === "CHANGED" || runStatus === "ALERT_TRIGGERED") {
      const eventType =
        runStatus === "ALERT_TRIGGERED"
          ? "monitor.alert.triggered"
          : "monitor.changed";

      const eventPayload = {
        runId: runRecord.id,
        status: runStatus,
        diff,
        matchedRules,
        data: extracted.data,
        httpStatus: fetched.httpStatus,
        durationMs,
      };

      await emitMonitorEvent(monitor, eventType, eventPayload);

      if (monitor.notifyInApp) {
        await prisma.notification
          .create({
            data: {
              organizationId: monitor.organizationId,
              type:
                runStatus === "ALERT_TRIGGERED"
                  ? "MONITOR_ALERT"
                  : "MONITOR_CHANGED",
              title:
                runStatus === "ALERT_TRIGGERED"
                  ? `Alert: ${monitor.name}`
                  : `Change detected: ${monitor.name}`,
              body:
                hasAlert
                  ? matchedRules.map((m) => m.reason).join("; ")
                  : `Updated data detected on ${monitor.url}`,
              metadata: { monitorId: monitor.id, runId: runRecord.id, diff },
            },
          })
          .catch(() => {});
      }

      if (monitor.webhookUrl && !options.skipWebhooks) {
        await enqueueWebhookDelivery({
          monitorId: monitor.id,
          organizationId: monitor.organizationId,
          webhookUrl: monitor.webhookUrl,
          webhookSecret: monitor.webhookSecret,
          eventType:
            runStatus === "ALERT_TRIGGERED"
              ? "MONITOR_ALERT_TRIGGERED"
              : "MONITOR_CHANGED",
          payload: {
            event: eventType,
            monitorId: monitor.id,
            monitorName: monitor.name,
            url: monitor.url,
            timestamp: completedAt.toISOString(),
            ...eventPayload,
          },
        });
      }
    } else if (isInitialRun) {
      await emitMonitorEvent(monitor, "monitor.initialized", {
        runId: runRecord.id,
        data: extracted.data,
      });
    }

    if (monitor.mode === "CONTINUOUS" && !skipReschedule) {
      await enqueueContinuousNext(monitor.id, nextDelay);
    }

    return { status: runStatus, durationMs, diff, matchedRules, data: extracted.data };
  } catch (error) {
    const completedAt = new Date();
    const durationMs = completedAt.getTime() - startedAt.getTime();
    const newFailures = (monitor.consecutiveFailures || 0) + 1;
    const shouldPause = newFailures >= DEFAULT_MAX_CONSECUTIVE_FAILURES;

    if (runRecord) {
      await prisma.monitorRun.update({
        where: { id: runRecord.id },
        data: {
          status: "FAILED",
          errorMessage: error.message,
          durationMs,
          completedAt,
        },
      });
    }

    await prisma.monitor.update({
      where: { id: monitor.id },
      data: {
        lastRunAt: completedAt,
        consecutiveFailures: newFailures,
        lastError: error.message,
        status: shouldPause ? "ERROR" : monitor.status,
      },
    });

    await emitMonitorEvent(monitor, "monitor.error", {
      error: error.message,
      consecutiveFailures: newFailures,
      autoPaused: shouldPause,
    }).catch(() => {});

    if (monitor.mode === "CONTINUOUS" && !shouldPause && !skipReschedule) {
      const retryDelay = Math.min(
        300_000,
        (monitor.intervalMs || DEFAULT_CONTINUOUS_INTERVAL_MS) * Math.pow(2, Math.min(4, newFailures))
      );
      await enqueueContinuousNext(monitor.id, retryDelay);
    }

    return { status: "FAILED", error: error.message };
  } finally {
    if (!options.skipLock) {
      await connection.del(lockKey).catch(() => {});
    }
  }
}

const monitorWorker = new Worker(
  "monitorQueue",
  async (job) => {
    const { monitorId } = job.data;
    return await executeMonitorRun(monitorId);
  },
  {
    connection,
    concurrency: Number(process.env.MONITOR_WORKER_CONCURRENCY) || 10,
  }
);

monitorWorker.on("failed", (job, err) => {
  console.error(`[MonitorWorker] Job ${job?.id} failed:`, err.message);
});

/**
 * Reconciles all ACTIVE monitors on server startup so schedules survive restarts.
 */
async function reconcileActiveMonitors() {
  try {
    const activeMonitors = await prisma.monitor.findMany({
      where: { status: "ACTIVE", deletedAt: null },
    });
    for (const m of activeMonitors) {
      await scheduleMonitor(m);
    }
    if (activeMonitors.length > 0) {
      console.log(`[Monitor] Reconciled ${activeMonitors.length} active monitor(s).`);
    }
  } catch (err) {
    console.error("[Monitor] Startup reconciliation error:", err.message);
  }
}

module.exports = {
  monitorWorker,
  executeMonitorRun,
  reconcileActiveMonitors,
  computeNextContinuousDelay,
};
