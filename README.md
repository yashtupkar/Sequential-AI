<div align="center">

# ⚡ Sequential AI — Parallel Web-Research & Monitoring Platform

A distributed, event-driven web-research API platform built for AI agents — decomposing complex queries into parallel search, extraction, fact-verification, and synthesis pipelines with real-time SSE observability.

## Built With

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg" width="24" height="24" alt="Node.js" align="center" />
  <strong>Node.js</strong>
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg" width="24" height="24" alt="React" align="center" />
  <strong>React</strong>
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/postgresql/postgresql-original.svg" width="24" height="24" alt="PostgreSQL" align="center" />
  <strong>PostgreSQL</strong>
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/redis/redis-original.svg" width="24" height="24" alt="Redis" align="center" />
  <strong>Redis</strong>
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/prisma/prisma-original.svg" width="24" height="24" alt="Prisma" align="center" />
  <strong>Prisma</strong>
  &nbsp;&nbsp;&nbsp;
  <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/tailwindcss/tailwindcss-original.svg" width="24" height="24" alt="Tailwind CSS" align="center" />
  <strong>Tailwind CSS</strong>
</p>

<br/>

[Overview](#platform-overview) •
[Features](#key-features) •
[Architecture](#system-architecture) •
[Pipeline Flow](#research-pipeline-sequence) •
[System Design](#core-system-design) •
[Dashboard](#analytics-dashboard) •
[Setup](#quick-start) •
[Trade-offs](#system-design-trade-offs)

</div>

---

## Platform Overview

Sequential AI is an API-first web-research and continuous monitoring platform designed for AI agents and developer workflows. Instead of forcing agents to search and scrape URLs one at a time, Sequential AI fans a single query out across specialized parallel workers, extracts structured facts, evaluates source quality, verifies claims, and streams live execution traces over Server-Sent Events (SSE).

### The Problem

Conventional agent web-research loops suffer from structural bottlenecks:

- **Sequential latency:** Fetching, scraping, and summarizing sources one-by-one compounds end-to-end response time.
- **Fragile extraction:** Naive `fetch` calls fail on JavaScript-rendered pages and noisy HTML markup.
- **Unverified synthesis:** Raw LLM summaries without claim verification or source-quality filtering introduce hallucinations.
- **Zero observability:** Long-running agent research jobs often operate as black boxes with no real-time step-level trace.

### The Solution

Sequential AI decouples request ingestion from research execution using **BullMQ + Redis** queues and a modular multi-stage worker pipeline:

- **Parallel Orchestration:** Decomposes queries into sub-queries and fans out search, scraping, and fact extraction concurrently.
- **Real-Time Observability:** Streams step-by-step execution events through an `EventBus` and `EventPipeline` over SSE.
- **Continuous Web Monitoring:** Tracks target URLs on schedules, computes content diffs, and delivers HMAC-signed webhooks with SSRF protection.

### Product Overview

![Sequential AI Dashboard Preview](./docs/dashboard-preview.webp)

---

## Key Features

- **Multi-Stage Research Pipeline:** Dedicated workers for sub-query planning, web search, content scraping, fact extraction, evaluation, synthesis, and verification.
- **Asynchronous Queue Orchestration:** Uses BullMQ and Redis to decouple API ingestion from heavy research and monitoring workloads.
- **Real-Time SSE Streaming:** Streams live `ExecutionTimeline` events from workers to clients and the dashboard via Redis-backed pub/sub and `EventPipeline`.
- **Web Monitor & Diff Engine:** Periodically fetches monitored URLs, extracts clean content, computes diffs (`diff.service.js`), and triggers webhook notifications.
- **SSRF Guard & HMAC Webhooks:** Protects outbound monitor fetches against internal network access (`ssrf.guard.js`) and signs webhook payloads (`webhook.signer.js`).
- **Quality Guardrails & Source Scoring:** Evaluates source quality, original-source attribution, and query constraints before final synthesis.
- **Dual-Auth & Multi-Tenancy:** Combines Clerk authentication for the dashboard with scoped, Postgres-backed API keys and tenant isolation for `/v1/*` endpoints.
- **Usage & Credit Billing:** Tracks per-task costs, markup/margin rules, and PayU payment/webhook flows for organization balances.
- **Interactive React Dashboard:** Provides task playgrounds, live monitor streams, API key management, webhook configuration, and usage analytics.

---

## System Architecture

Sequential AI separates API ingestion, asynchronous queue orchestration, worker execution, persistent storage, and dashboard presentation into independent layers.

### Architecture Components

| Component | Responsibility |
|---|---|
| **Express 5 API (`server/`)** | Handles REST endpoints, Clerk/API-key auth, tenant isolation, validation, and SSE streams. |
| **BullMQ Orchestrator (`orchestrator/`)** | Manages task, monitor, and webhook queues (`queue.js`, `processor.js`, `monitor.processor.js`, `webhook.processor.js`). |
| **Worker Pool (`workers/`)** | Executes standalone research stages (`SubQueryWorker`, `SearchWorker`, `ScraperWorker`, `FactExtractorWorker`, `EvaluateWorker`, `SynthesisWorker`, `VerificationWorker`, `OpenRouterWorker`). |
| **SSE Event Pipeline (`sse/`)** | Normalizes worker lifecycle events via `eventBus.js`, `EventMapper.js`, `EventPipeline.js`, and `ExecutionTimeline.js`. |
| **Monitor Engine (`services/monitor/`)** | Performs SSRF-safe fetching, content extraction, diff detection, and HMAC-signed webhook delivery. |
| **PostgreSQL + Prisma** | Stores organizations, users, API keys, tasks, monitors, billing balances, and structured execution records. |
| **Redis (`ioredis`)** | Powers BullMQ job queues and real-time pub/sub messaging for SSE streams. |
| **React Dashboard (`dashboard/`)** | Displays task execution, live telemetry, API keys, webhooks, and organization usage analytics. |

### Layered Responsibilities

**API & Ingestion Layer**

Validates incoming requests with `ajv` schemas, enforces organization/tenant context (`tenant.middleware.js`), authenticates via API keys or Clerk sessions, and enqueues jobs onto BullMQ.

**Orchestration & Worker Layer**

Consumes queued tasks, coordinates parallel sub-query execution and evidence aggregation (`evidenceAggregator.js`, `TaskExecutionContext.js`), and runs LLM calls via OpenRouter.

**Storage & Messaging Layer**

Persists relational state with Prisma (`@prisma/adapter-pg`) on PostgreSQL while using Redis for BullMQ job state and SSE event distribution.

**Presentation Layer**

Serves the React 19 + Tailwind CSS v4 dashboard (`dashboard/`) for running playground tasks, inspecting live timelines, and managing workspace keys and billing.

---

## Research Pipeline Sequence

When a client submits a research task, the platform executes a structured multi-stage pipeline while streaming progress in real time:

1. **Task Submission:** Client sends a research request to `/api/v1/tasks` with an API key or dashboard session.
2. **Context & Validation:** Middleware authenticates the organization, validates payloads, and initializes `TaskExecutionContext`.
3. **Queue Enqueueing:** The API enqueues the job in BullMQ (`queue.js`) and returns the task identifier without blocking on full execution.
4. **Sub-Query Planning:** `SubQueryWorker` and `research-planning.service.js` decompose the prompt into targeted sub-queries.
5. **Parallel Search & Scraping:** `SearchWorker` (Serper API) discovers candidate URLs while `ScraperWorker` (Jina Reader / Cheerio) extracts clean page content.
6. **Fact Extraction & Scoring:** `FactExtractorWorker` and `source-quality.service.js` extract structured claims and score source credibility.
7. **Evaluation & Guardrails:** `EvaluateWorker` and `quality-guardrails.service.js` check coverage against `query-constraint.service.js`.
8. **Synthesis & Verification:** `SynthesisWorker` produces a cited response and `VerificationWorker` cross-checks claims against collected evidence.
9. **Live SSE Streaming:** Throughout steps 4–8, `EventPipeline` emits timeline events over SSE (`stream.controller.js`) so clients observe every stage live.

---

## Core System Design

### 1. Standalone, Composable Workers

All research workers extend `BaseWorker` (`server/src/workers/base.worker.js`) and are implemented as standalone CommonJS modules decoupled from Express and database models. Each worker accepts optional `{ fetch }` or transport overrides, enabling isolated unit and integration testing (`workers.test.js`, `workers.integration.test.js`) as well as direct CLI verification scripts (`npm run check:search`, `npm run check:scrape`, `npm run check:synthesis`).

### 2. Evidence Aggregation & Quality Guardrails

Rather than passing raw scraped HTML directly into a single prompt, `modules/tasks/` (`evidenceBuilder.js`, `evidenceAggregator.js`, `sourceManager.js`) structures extracted facts per source. Downstream services (`original-source.service.js`, `quality-guardrails.service.js`, `quality-metrics.service.js`) enforce citation integrity and constraint satisfaction before synthesis completes.

### 3. Real-Time SSE Execution Timeline

Long-running research tasks emit structured lifecycle events through `eventBus.js`, mapped by `EventMapper.js` and ordered by `ExecutionTimeline.js`. This allows the dashboard and API consumers to render live worker progress, latency, and intermediate findings without polling.

### 4. SSRF-Protected Web Monitoring & Signed Webhooks

The monitoring subsystem (`services/monitor/`) decouples scheduled URL polling from main research queues (`monitor.queue.js`, `monitor.processor.js`):

- **SSRF Protection:** `ssrf.guard.js` validates target URLs before fetching to block private/loopback network ranges.
- **Diff Detection:** `diff.service.js` compares extracted snapshots to detect meaningful page changes.
- **Signed Delivery:** `webhook.processor.js` and `webhook.signer.js` deliver change notifications with cryptographic signatures.

### 5. Dual Authentication & Tenant Isolation

Sequential AI separates human dashboard access from programmatic agent access:

- **Dashboard Routes:** Protected by Clerk session authentication (`@clerk/clerk-react` + server auth middleware).
- **Programmatic API Routes:** Protected by organization-scoped API keys (`apikeys.controller.js`) and `tenant.middleware.js` for strict multi-tenant data isolation.

---

## Analytics Dashboard

The frontend (`dashboard/`) is built with React 19, Vite 8, Tailwind CSS v4, and Recharts, providing:

- **Overview & Telemetry:** Snapshot of task executions, active workflows, latency, and credit balance.
- **Task & Monitor Playgrounds:** Interactive UI to trigger research tasks, inspect live SSE traces, and configure URL monitors.
- **Workspace Management:** Self-service API key creation/revocation, webhook endpoint management, team roles, and billing/usage views.

---

## System Design Trade-offs

| Decision | Advantages | Trade-offs |
|---|---|---|
| **BullMQ + Redis** | Built-in retries, concurrency control, job separation (tasks, monitors, webhooks), and Redis pub/sub for SSE. | Requires Redis availability for both queueing and real-time event streaming. |
| **PostgreSQL + Prisma** | Strong relational integrity for multi-tenant orgs, API keys, billing ledgers, and task records. | Requires schema migrations and connection pooling (`@prisma/adapter-pg`) in serverless/cloud deployments. |
| **OpenRouter Multi-Model Routing** | Flexible model selection (`model-selection.service.js`) across providers without hardcoding a single LLM vendor. | External API latency and rate limits depend on upstream provider availability. |
| **Standalone Worker Modules** | Workers can be tested independently with `node --test` and reused across queues or scripts. | Requires explicit context wiring in `processor.js` and `TaskExecutionContext.js`. |
| **SSE over WebSockets** | Lightweight unidirectional streaming over standard HTTP with simple proxy/load-balancer compatibility. | Client-to-server control actions still use standard REST endpoints. |

---

## Quick Start

### Prerequisites

- **Node.js** `>= 20.0.0`
- **pnpm** `>= 9` (or `npm`)
- **PostgreSQL** & **Redis** (local or cloud, e.g., Supabase + Upstash)

### 1. Clone & Configure Environment

```bash
git clone https://github.com/yashtupkar/Sequential-AI.git
cd Sequential-AI
```

Copy the environment templates and fill in your credentials:

```bash
cp server/.env.example server/.env
cp dashboard/.env.example dashboard/.env
```

Key variables required in `server/.env`:
- `DATABASE_URL` — PostgreSQL connection string
- `REDIS_URL` — Redis connection string
- `JWT_SECRET` — Secret for token signing
- `OPENROUTER_API_KEY` — LLM provider key
- `SERPER_API_KEY` — Web search API key
- `JINA_API_KEY` — Web scraping / reader API key

### 2. Start Backend (`server/`)

```bash
cd server
pnpm install
npx prisma generate
pnpm dev
```

### 3. Start Dashboard (`dashboard/`)

```bash
cd dashboard
pnpm install
pnpm dev
```

### 4. Run Worker Tests

```bash
cd server
pnpm test
```

---

## Documentation

Additional architecture and specification documents are available in [`./docs/`](./docs/):

- [`ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — Detailed system architecture and component design
- [`DATABASE_DESIGN.md`](./docs/DATABASE_DESIGN.md) — Schema and relational data modeling
- [`STREAMING_API.md`](./docs/STREAMING_API.md) — SSE event format and streaming contract
- [`SDK_GUIDE.md`](./docs/SDK_GUIDE.md) — SDK design and integration guide
- [`PRD.md`](./docs/PRD.md) & [`SRS.md`](./docs/SRS.md) — Product and software specifications

---

## Future Roadmap

- [ ] **SDK Package Release:** Publish `@sequential-ai/sdk` with typed Task, Monitor, and SSE streaming helpers.
- [ ] **Vector Memory Expansion:** Expand semantic search and persistent research memory across organization tasks.
- [ ] **Distributed Worker Scaling:** Run dedicated worker processes independently from the Express API server.
- [ ] **Advanced Alerting & Observability:** Add OpenTelemetry tracing and expanded webhook retry/DLQ inspection in the dashboard.

---

## License

This project is licensed under the MIT License — see the [LICENSE](./LICENSE) file for details.

---

<div align="center">

**Sequential AI — Parallel Web-Research & Monitoring for AI Agents**

Built with Node.js, Express, BullMQ, PostgreSQL, Prisma, Redis, and React.

</div>
