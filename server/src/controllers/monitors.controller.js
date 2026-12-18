const prisma = require("../db/db-connection");
const eventBus = require("../sse/eventBus");
const { validateTargetUrl } = require("../services/monitor/ssrf.guard");
const {
  scheduleMonitor,
  unscheduleMonitor,
  enqueueImmediateRun,
} = require("../orchestrator/monitor.queue");

const VALID_MODES = ["SCHEDULED", "CONTINUOUS"];
const VALID_TARGET_TYPES = ["AUTO", "WEBPAGE", "JSON_API", "RSS_FEED"];
const VALID_EXTRACTION_MODES = [
  "FULL_TEXT",
  "JSONPATH",
  "CSS_SELECTOR",
  "LLM_SCHEMA",
];

/**
 * POST /api/v1/monitors
 */
const createMonitor = async (req, res) => {
  try {
    const organizationId = req.organizationId;
    const {
      name,
      url,
      mode = "SCHEDULED",
      targetType = "AUTO",
      extractionMode = "LLM_SCHEMA",
      cronExpression,
      timezone = "UTC",
      intervalMs,
      maxIntervalMs,
      requestConfig,
      extractionConfig,
      alertRules,
      webhookUrl,
      webhookSecret,
      notifyInApp = true,
      runImmediately = true,
    } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: "name is required" });
    }

    await validateTargetUrl(url);

    if (webhookUrl) {
      await validateTargetUrl(webhookUrl);
    }

    const normMode = String(mode).toUpperCase();
    if (!VALID_MODES.includes(normMode)) {
      return res.status(400).json({ error: `Invalid mode. Must be one of: ${VALID_MODES.join(", ")}` });
    }

    const normTarget = String(targetType).toUpperCase();
    if (!VALID_TARGET_TYPES.includes(normTarget)) {
      return res.status(400).json({ error: `Invalid targetType. Must be one of: ${VALID_TARGET_TYPES.join(", ")}` });
    }

    const normExtract = String(extractionMode).toUpperCase();
    if (!VALID_EXTRACTION_MODES.includes(normExtract)) {
      return res.status(400).json({ error: `Invalid extractionMode. Must be one of: ${VALID_EXTRACTION_MODES.join(", ")}` });
    }

    if (normMode === "SCHEDULED" && !cronExpression && !intervalMs) {
      return res.status(400).json({
        error: "SCHEDULED mode requires either cronExpression or intervalMs",
      });
    }

    const resolvedIntervalMs =
      normMode === "CONTINUOUS"
        ? Math.max(5_000, Number(intervalMs) || 15_000)
        : intervalMs
          ? Math.max(10_000, Number(intervalMs))
          : null;

    const monitor = await prisma.monitor.create({
      data: {
        organizationId,
        createdByUserId: req.user?.dbUserId || null,
        name: String(name).trim(),
        url: String(url).trim(),
        mode: normMode,
        status: "ACTIVE",
        targetType: normTarget,
        extractionMode: normExtract,
        cronExpression: cronExpression || null,
        timezone,
        intervalMs: resolvedIntervalMs,
        maxIntervalMs: maxIntervalMs ? Number(maxIntervalMs) : null,
        requestConfig: requestConfig || null,
        extractionConfig: extractionConfig || null,
        alertRules: alertRules || { onChange: true },
        webhookUrl: webhookUrl || null,
        webhookSecret: webhookSecret || null,
        notifyInApp: Boolean(notifyInApp),
      },
    });

    await scheduleMonitor(monitor);

    if (runImmediately) {
      await enqueueImmediateRun(monitor.id, "initial");
    }

    res.status(201).json({ data: monitor });
  } catch (err) {
    if (err.status === 400) {
      return res.status(400).json({ error: err.message, code: err.code });
    }
    console.error("Error creating monitor:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * GET /api/v1/monitors
 */
const listMonitors = async (req, res) => {
  try {
    const organizationId = req.organizationId;
    const includeDeleted = req.query.includeDeleted === "true";
    const monitors = await prisma.monitor.findMany({
      where: includeDeleted
        ? { organizationId }
        : { organizationId, deletedAt: null },
      orderBy: { createdAt: "desc" },
      include: {
        snapshots: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true, data: true, contentHash: true, createdAt: true },
        },
        runs: {
          orderBy: { startedAt: "asc" },
          take: 1,
          select: { id: true, status: true, startedAt: true },
        },
        _count: { select: { runs: true, snapshots: true, events: true } },
      },
    });

    res.json({ data: monitors });
  } catch (err) {
    console.error("Error listing monitors:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * GET /api/v1/monitors/:id
 */
const getMonitor = async (req, res) => {
  try {
    const monitor = await prisma.monitor.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId,
      },
      include: {
        snapshots: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
        runs: {
          orderBy: { startedAt: "desc" },
          take: 25,
        },
        events: {
          orderBy: { sequence: "desc" },
          take: 50,
        },
        _count: { select: { runs: true, snapshots: true, events: true } },
      },
    });

    if (!monitor) {
      return res.status(404).json({ error: "Monitor not found" });
    }

    res.json({ data: monitor });
  } catch (err) {
    console.error("Error getting monitor:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * PATCH /api/v1/monitors/:id
 */
const updateMonitor = async (req, res) => {
  try {
    const existing = await prisma.monitor.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId,
        deletedAt: null,
      },
    });

    if (!existing) {
      return res.status(404).json({ error: "Monitor not found" });
    }

    const updates = {};
    const {
      name,
      url,
      mode,
      targetType,
      extractionMode,
      cronExpression,
      timezone,
      intervalMs,
      maxIntervalMs,
      requestConfig,
      extractionConfig,
      alertRules,
      webhookUrl,
      webhookSecret,
      notifyInApp,
    } = req.body;

    if (url !== undefined) {
      await validateTargetUrl(url);
      updates.url = String(url).trim();
    }
    if (webhookUrl !== undefined) {
      if (webhookUrl) await validateTargetUrl(webhookUrl);
      updates.webhookUrl = webhookUrl || null;
    }
    if (name !== undefined) updates.name = String(name).trim();
    if (mode !== undefined) updates.mode = String(mode).toUpperCase();
    if (targetType !== undefined) updates.targetType = String(targetType).toUpperCase();
    if (extractionMode !== undefined) updates.extractionMode = String(extractionMode).toUpperCase();
    if (cronExpression !== undefined) updates.cronExpression = cronExpression;
    if (timezone !== undefined) updates.timezone = timezone;
    if (intervalMs !== undefined) updates.intervalMs = Number(intervalMs);
    if (maxIntervalMs !== undefined) updates.maxIntervalMs = maxIntervalMs ? Number(maxIntervalMs) : null;
    if (requestConfig !== undefined) updates.requestConfig = requestConfig;
    if (extractionConfig !== undefined) updates.extractionConfig = extractionConfig;
    if (alertRules !== undefined) updates.alertRules = alertRules;
    if (webhookSecret !== undefined) updates.webhookSecret = webhookSecret;
    if (notifyInApp !== undefined) updates.notifyInApp = Boolean(notifyInApp);

    const updated = await prisma.monitor.update({
      where: { id: existing.id },
      data: updates,
    });

    await unscheduleMonitor(updated.id);
    if (updated.status === "ACTIVE") {
      await scheduleMonitor(updated);
    }

    res.json({ data: updated });
  } catch (err) {
    if (err.status === 400) {
      return res.status(400).json({ error: err.message, code: err.code });
    }
    console.error("Error updating monitor:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * DELETE /api/v1/monitors/:id
 */
const deleteMonitor = async (req, res) => {
  try {
    const existing = await prisma.monitor.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.organizationId,
        deletedAt: null,
      },
    });

    if (!existing) {
      return res.status(404).json({ error: "Monitor not found" });
    }

    await unscheduleMonitor(existing.id);

    await prisma.monitor.update({
      where: { id: existing.id },
      data: {
        status: "DELETED",
        deletedAt: new Date(),
      },
    });

    res.json({ message: "Monitor deleted" });
  } catch (err) {
    console.error("Error deleting monitor:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * POST /api/v1/monitors/:id/pause
 */
const pauseMonitor = async (req, res) => {
  try {
    const existing = await prisma.monitor.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId, deletedAt: null },
    });
    if (!existing) return res.status(404).json({ error: "Monitor not found" });

    await unscheduleMonitor(existing.id);
    const updated = await prisma.monitor.update({
      where: { id: existing.id },
      data: { status: "PAUSED", nextRunAt: null },
    });

    res.json({ data: updated });
  } catch (err) {
    console.error("Error pausing monitor:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * POST /api/v1/monitors/:id/resume
 */
const resumeMonitor = async (req, res) => {
  try {
    const existing = await prisma.monitor.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId, deletedAt: null },
    });
    if (!existing) return res.status(404).json({ error: "Monitor not found" });

    const updated = await prisma.monitor.update({
      where: { id: existing.id },
      data: {
        status: "ACTIVE",
        consecutiveFailures: 0,
        lastError: null,
      },
    });

    await scheduleMonitor(updated);
    await enqueueImmediateRun(updated.id, "resume");

    res.json({ data: updated });
  } catch (err) {
    console.error("Error resuming monitor:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * POST /api/v1/monitors/:id/trigger
 */
const triggerMonitor = async (req, res) => {
  try {
    const existing = await prisma.monitor.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId, deletedAt: null },
    });
    if (!existing) return res.status(404).json({ error: "Monitor not found" });

    const jobId = await enqueueImmediateRun(existing.id, "manual");
    res.status(202).json({ message: "Monitor run enqueued", jobId });
  } catch (err) {
    console.error("Error triggering monitor:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * GET /api/v1/monitors/:id/runs
 */
const getMonitorRuns = async (req, res) => {
  try {
    const existing = await prisma.monitor.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ error: "Monitor not found" });

    const limit = Math.min(100, Number(req.query.limit) || 25);
    const runs = await prisma.monitorRun.findMany({
      where: { monitorId: existing.id },
      orderBy: { startedAt: "desc" },
      take: limit,
    });

    res.json({ data: runs });
  } catch (err) {
    console.error("Error fetching monitor runs:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * GET /api/v1/monitors/:id/snapshots
 */
const getMonitorSnapshots = async (req, res) => {
  try {
    const existing = await prisma.monitor.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) return res.status(404).json({ error: "Monitor not found" });

    const limit = Math.min(50, Number(req.query.limit) || 20);
    const snapshots = await prisma.monitorSnapshot.findMany({
      where: { monitorId: existing.id },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    res.json({ data: snapshots });
  } catch (err) {
    console.error("Error fetching monitor snapshots:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

/**
 * GET /api/v1/monitors/:id/stream
 * Real-time SSE stream for a single monitor with Last-Event-ID replay.
 */
const streamMonitorEvents = async (req, res) => {
  try {
    const monitor = await prisma.monitor.findFirst({
      where: { id: req.params.id, organizationId: req.organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!monitor) return res.status(404).json({ error: "Monitor not found" });

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.write(`: connected\n\n`);

    const lastSeq = req.headers["last-event-id"]
      ? parseInt(req.headers["last-event-id"], 10)
      : 0;

    if (lastSeq > 0) {
      const missed = await prisma.monitorEvent.findMany({
        where: { monitorId: monitor.id, sequence: { gt: lastSeq } },
        orderBy: { sequence: "asc" },
      });
      for (const ev of missed) {
        res.write(`id: ${ev.sequence}\nevent: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
      }
    }

    const unsubscribe = await eventBus.subscribeChannel(
      `monitor-events:${monitor.id}`,
      (eventData) => {
        res.write(
          `id: ${eventData.sequence}\nevent: ${eventData.type}\ndata: ${JSON.stringify(eventData)}\n\n`
        );
      }
    );

    const heartbeat = setInterval(() => {
      res.write(`: heartbeat\n\n`);
    }, 20_000);

    req.on("close", async () => {
      clearInterval(heartbeat);
      await unsubscribe();
    });
  } catch (err) {
    console.error("Error in monitor SSE stream:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error" });
    }
  }
};

/**
 * GET /api/v1/monitors/stream
 * Org-wide real-time SSE stream across all monitors.
 */
const streamOrgMonitors = async (req, res) => {
  try {
    const organizationId = req.organizationId;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.write(`: connected\n\n`);

    const unsubscribe = await eventBus.subscribeChannel(
      `org-monitors:${organizationId}`,
      (eventData) => {
        res.write(
          `id: ${eventData.sequence}\nevent: ${eventData.type}\ndata: ${JSON.stringify(eventData)}\n\n`
        );
      }
    );

    const heartbeat = setInterval(() => {
      res.write(`: heartbeat\n\n`);
    }, 20_000);

    req.on("close", async () => {
      clearInterval(heartbeat);
      await unsubscribe();
    });
  } catch (err) {
    console.error("Error in org monitors SSE stream:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error" });
    }
  }
};

module.exports = {
  createMonitor,
  listMonitors,
  getMonitor,
  updateMonitor,
  deleteMonitor,
  pauseMonitor,
  resumeMonitor,
  triggerMonitor,
  getMonitorRuns,
  getMonitorSnapshots,
  streamMonitorEvents,
  streamOrgMonitors,
};
