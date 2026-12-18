const prisma = require("../db/db-connection");
const { enqueuePlanJob } = require("../orchestrator/queue");
const billingService = require("../services/billing.service");
const EventMapper = require("../sse/EventMapper");

// ─────────────────────────────────────────────────────────────
// POST /v1/tasks
// Body: { query, mode?, taskSpec?, responseFormat?, includeTrace? }
//
// responseFormat: "markdown" (default) | "json"
//   Tells the LLM synthesizer which format to produce — only ONE format
//   is generated per call so no tokens are wasted on double-generation.
//
// includeTrace: false (default) | true
//   When true, the GET response includes a `basis` array with the agent's
//   reasoning, per-source citations and a confidence score. Omitted by
//   default to keep payloads small for programmatic consumers.
// ─────────────────────────────────────────────────────────────
const createTask = async (req, res) => {
  try {
    const {
      query,
      mode = "FAST",
      taskSpec,
      responseFormat = "markdown",
      includeTrace = true,
    } = req.body;

    const organizationId = req.organizationId;

    if (!query) {
      return res.status(400).json({ error: "query is required" });
    }

    const validModes = ["FAST", "STANDARD", "DEEP"];
    if (!validModes.includes(mode.toUpperCase())) {
      return res
        .status(400)
        .json({ error: "Invalid mode. Must be FAST, STANDARD, or DEEP" });
    }

    const validFormats = ["markdown", "json"];
    if (!validFormats.includes(responseFormat.toLowerCase())) {
      return res
        .status(400)
        .json({ error: "Invalid responseFormat. Must be 'markdown' or 'json'" });
    }

    // Check balance before creating task (mode-aware minimum required balance)
    const normalizedMode = mode.toUpperCase();
    const minRequiredByMode = { FAST: 0.01, STANDARD: 0.05, DEEP: 0.10 };
    const minRequiredBalance = minRequiredByMode[normalizedMode] || 0.01;
    const balanceCheck = await billingService.checkBalance(organizationId, minRequiredBalance);

    if (balanceCheck.currentBalance <= 0 || !balanceCheck.hasSufficientBalance) {
      return res.status(402).json({
        error: "Insufficient credits",
        message: `Insufficient credits ($${balanceCheck.currentBalance.toFixed(2)} available, $${minRequiredBalance.toFixed(2)} minimum required for ${normalizedMode} mode). Please add credits on the Billing page to continue.`,
        currentBalance: balanceCheck.currentBalance,
        requiredAmount: minRequiredBalance,
        balanceStatus: balanceCheck.balanceStatus,
        suggestedAmount: Math.max(5.00, balanceCheck.deficit + 5.00)
      });
    }

    const task = await prisma.task.create({
      data: {
        organizationId,
        query,
        status: "PENDING",
        mode: mode.toUpperCase(),
        // Persist caller preferences so the synthesizer and GET endpoint can
        // honour them without requiring the client to re-send them.
        input: {
          query,
          mode: mode.toUpperCase(),
          taskSpec: taskSpec || null,
          responseFormat: responseFormat.toLowerCase(),
          includeTrace: Boolean(includeTrace),
        },
      },
    });

    // Kick off the research pipeline — pass responseFormat so the SYNTHESIZE
    // worker knows which format to generate (avoids wasting LLM tokens).
    await enqueuePlanJob(
      task.id,
      organizationId,
      query,
      mode.toUpperCase(),
      taskSpec,
      responseFormat.toLowerCase()
    );

    res.status(201).json({
      id: task.id,
      status: task.status,
      mode: task.mode,
      output: null,
      sources: [],
      usage: {
        tokens: { input: 0, output: 0, cached: 0, total: 0 },
        cost: 0,
        duration_ms: null
      },
      timestamps: {
        created_at: task.createdAt,
        completed_at: null
      }
    });
  } catch (err) {
    console.error("Error creating task:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /v1/tasks/:id
// Returns the task in the canonical { run, output } envelope.
// The `basis` reasoning trace is only included when includeTrace was
// set to true at creation time — keeps bandwidth low for simple polls.
// ─────────────────────────────────────────────────────────────
const getTaskStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const task = await prisma.task.findUnique({
      where: { id },
      include: { workerRuns: true, taskEvidences: true },
    });

    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    // Read per-task settings that were persisted at creation time.
    const taskInput = task.input || {};
    const responseFormat = taskInput.responseFormat || "markdown";
    const includeTrace = taskInput.includeTrace !== false;

    const scrapeRuns = task.workerRuns?.filter(r => r.workerType === "SCRAPE" && r.status === "COMPLETED") || [];
    const evidences = Array.isArray(task.taskEvidences) ? task.taskEvidences : [];
    const taskSources = (Array.isArray(task.sources) ? task.sources : []).map(src => {
      const scrapeRun = scrapeRuns.find(r => r.input?.url === src.url || r.output?.url === src.url);
      const matchingExcerpts = evidences
        .filter(ev => ev.sourceUrl === src.url || ev.sourceId === src.id)
        .map(ev => ev.evidence || ev.claim)
        .filter(Boolean);

      if (matchingExcerpts.length === 0 && scrapeRun?.output?.content) {
        const snippet = String(scrapeRun.output.content)
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 320);
        if (snippet) matchingExcerpts.push(snippet);
      }

      return {
        id: src.id,
        title: scrapeRun?.output?.title || src.title || null,
        domain: src.domain,
        url: src.url,
        excerpts: matchingExcerpts.slice(0, 2),
      };
    });
    let basis;
    if (includeTrace && task.status === "COMPLETED") {
      const fallbackReasoning =
        taskSources.length > 0
          ? `Synthesized from ${taskSources.length} verified sources and ${evidences.length} extracted evidence claims for "${task.query}".`
          : `Synthesized research findings for "${task.query}".`;
      basis = [
        {
          field: "output",
          citations: taskSources.map((src) => ({
            title: src.title || null,
            url: src.url || null,
            excerpts: Array.isArray(src.excerpts) ? src.excerpts : [],
          })),
          reasoning: task.execution?.synthesisReasoning || fallbackReasoning,
          confidence: task.execution?.confidence ?? 0.9,
        },
      ];
    }

    const isCompleted = task.status === "COMPLETED";

    const usage = {
      tokens: task.usage?.tokens || { input: 0, output: 0, cached: 0, total: task.tokensUsed || 0 },
      cost: Number(task.billableCost || task.costTotal || 0),
      duration_ms: task.executionTimeMs || null
    };

    const includes = (req.query.include || "").split(",");
    const includeMetadata = includes.includes("metadata");
    const includeTraceData = includes.includes("trace");

    const allEvidence = [];
    task.workerRuns?.forEach(run => {
      if (run.workerType === "EXTRACT" && run.status === "COMPLETED" && run.output && Array.isArray(run.output.evidence)) {
        run.output.evidence.forEach(ev => {
          const sourceInfo = taskSources.find(s => s.id === ev.sourceId);
          allEvidence.push({
            claim: ev.claim,
            url: sourceInfo ? sourceInfo.url : ev.sourceId,
            confidence: ev.confidence
          });
        });
      }
    });

    const responsePayload = {
      id: task.id,
      query: task.query,
      status: task.status,
      mode: task.mode,
      responseFormat,
      includeTrace,
      taskSpec: taskInput.taskSpec || null,
      output: isCompleted
        ? {
            type: responseFormat,
            content: task.output?.answer || task.resultAnswer || null,
            ...(basis !== undefined && { basis }),
          }
        : null,
      sources: taskSources,
      evidence: allEvidence,
      usage,
      timestamps: {
        created_at: task.createdAt,
        started_at: task.startedAt || task.createdAt,
        completed_at: task.completedAt || null,
      },
    };

    if (includeMetadata) {
      const exec = task.execution || {};
      responsePayload.metadata = {
        run: {
          id: task.id,
          attempt: 1,
          status: task.status,
          started_at: task.startedAt || task.createdAt,
          completed_at: task.completedAt || null,
          duration_ms: task.executionTimeMs || null
        },
        executionSummary: (() => {
          const searches = task.workerRuns?.filter(r => r.workerType === "SEARCH").length || 0;
          const fetched = task.workerRuns?.filter(r => r.workerType === "SCRAPE" && r.status === "COMPLETED").length || 0;
          const failed = task.workerRuns?.filter(r => r.workerType === "SCRAPE" && r.status === "FAILED").length || 0;
          const discovered = taskSources.length || (fetched + failed);
          
          let extractedFacts = 0;
          task.workerRuns?.filter(r => r.workerType === "EXTRACT" && r.status === "COMPLETED").forEach(r => {
             if (r.output && Array.isArray(r.output.data)) {
               extractedFacts += r.output.data.length;
             } else if (r.output && Array.isArray(r.output.facts)) {
               extractedFacts += r.output.facts.length;
             } else if (r.output && Array.isArray(r.output.evidence)) {
               extractedFacts += r.output.evidence.length;
             }
          });

          return {
            workers: {
              total: task.workerRuns?.length || 0,
              completed: task.workerRuns?.filter(r => r.status === "COMPLETED").length || 0,
              failed: task.workerRuns?.filter(r => r.status === "FAILED").length || 0
            },
            searches: exec.metrics?.sources?.discovered || searches,
            sources: {
              discovered: exec.metrics?.sources?.discovered || discovered,
              fetched: exec.metrics?.sources?.fetched || fetched,
              failed: exec.metrics?.sources?.failed || failed
            },
            facts: {
              extracted: exec.metrics?.facts || extractedFacts
            }
          };
        })()
      };
    }

    if (includeTraceData) {
      responsePayload.trace = {
        workers: (task.workerRuns || [])
          .sort((a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime())
          .map((run, index) => {
            const w = {
              sequence: index + 1,
              id: run.id,
              input:run.input,
              type: run.workerType.toLowerCase(),
              status: run.status.toLowerCase(),
              started_at: run.startedAt,
              completed_at: run.completedAt,
              duration_ms: run.durationMs,
            };
            if (run.usage && run.usage.tokens) {
              const t = run.usage.tokens;
              w.usage = { 
                tokens: {
                  input: t.input ?? t.prompt ?? 0,
                  output: t.output ?? t.completion ?? 0,
                  cached: t.cached ?? 0,
                  total: t.total ?? 0
                } 
              };
            } else if (run.tokensUsed > 0) {
              w.usage = { tokens: { input: 0, output: 0, cached: 0, total: run.tokensUsed } };
            }
            if (run.status === "FAILED") {
              w.error = {
                code: "WORKER_FAILED",
                message: run.errorMessage || "Worker failed during execution"
              };
            }
            return w;
        })
      };
    }

    res.json(responsePayload);
   
  } catch (err) {
    console.error("Error fetching task:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

// ─────────────────────────────────────────────────────────────
// GET /v1/tasks
// Returns the list of tasks for the organization
// ─────────────────────────────────────────────────────────────
const getTasks = async (req, res) => {
  try {
    const organizationId = req.organizationId;
    const tasks = await prisma.task.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    const formattedTasks = tasks.map(task => {
      const taskInput = task.input || {};
      const responseFormat = taskInput.responseFormat || "markdown";
      const includeTrace = Boolean(taskInput.includeTrace);
      const isCompleted = task.status === "COMPLETED";

      const usage = {
        tokens: task.usage?.tokens || { input: 0, output: 0, cached: 0, total: task.tokensUsed || 0 },
        cost: Number(task.billableCost || task.costTotal || 0),
        duration_ms: task.executionTimeMs || null
      };

      const taskSources = Array.isArray(task.sources) ? task.sources : [];

      return {
        id: task.id,
        query: task.query,
        status: task.status,
        mode: task.mode,
        output: isCompleted ? {
            type: responseFormat,
            content: task.output?.answer || task.resultAnswer || null,
        } : null,
        sources: taskSources,
        usage,
        timestamps: {
          created_at: task.createdAt,
          completed_at: task.completedAt || null,
        },
      };
    });

    res.json(formattedTasks);
  } catch (err) {
    console.error("Error fetching tasks:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

// ─────────────────────────────────────────────────────────────
// POST /v1/tasks/:id/cancel
// Manually stop a pending/running task
// ─────────────────────────────────────────────────────────────
const cancelTask = async (req, res) => {
  try {
    const { id } = req.params;
    const organizationId = req.organizationId;

    const task = await prisma.task.findUnique({ where: { id } });
    if (!task || (organizationId && task.organizationId !== organizationId)) {
      return res.status(404).json({ error: "Task not found" });
    }

    if (["COMPLETED", "FAILED", "CANCELED"].includes(task.status)) {
      return res.json({
        id: task.id,
        status: task.status,
        canceledAt: task.completedAt || null,
      });
    }

    const now = new Date();
    const updated = await prisma.task.update({
      where: { id },
      data: {
        status: "CANCELED",
        completedAt: now,
        metadata: {
          ...(typeof task.metadata === "object" && task.metadata !== null ? task.metadata : {}),
          canceledAt: now.toISOString(),
          cancelReason: "Manually stopped by user",
        },
      },
    });

    EventMapper.mapTaskCancelled(id, "Manually stopped by user");

    res.json({
      id: updated.id,
      status: updated.status,
      canceledAt: updated.completedAt,
      message: "Manually stopped by user",
    });
  } catch (err) {
    console.error("Error canceling task:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

module.exports = {
  createTask,
  getTaskStatus,
  getTasks,
  cancelTask,
};
