const express = require("express");
const router = express.Router();
const monitorsController = require("../../controllers/monitors.controller");
const { protectOrApiKey } = require("../../middlewares/auth.middleware");

// Org-wide real-time SSE stream (must be before /:id)
router.get("/stream", protectOrApiKey, monitorsController.streamOrgMonitors);

// CRUD
router.post("/", protectOrApiKey, monitorsController.createMonitor);
router.get("/", protectOrApiKey, monitorsController.listMonitors);
router.get("/:id", protectOrApiKey, monitorsController.getMonitor);
router.patch("/:id", protectOrApiKey, monitorsController.updateMonitor);
router.delete("/:id", protectOrApiKey, monitorsController.deleteMonitor);

// Lifecycle & on-demand trigger
router.post("/:id/pause", protectOrApiKey, monitorsController.pauseMonitor);
router.post("/:id/resume", protectOrApiKey, monitorsController.resumeMonitor);
router.post("/:id/trigger", protectOrApiKey, monitorsController.triggerMonitor);

// History & single-monitor SSE stream
router.get("/:id/runs", protectOrApiKey, monitorsController.getMonitorRuns);
router.get("/:id/snapshots", protectOrApiKey, monitorsController.getMonitorSnapshots);
router.get("/:id/stream", protectOrApiKey, monitorsController.streamMonitorEvents);

module.exports = router;
