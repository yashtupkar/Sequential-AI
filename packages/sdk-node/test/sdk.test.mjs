import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { createRequire } from "node:module";

import SequentialAI, {
  SequentialAI as NamedSequentialAI,
  TaskFailedError,
  AuthenticationError,
} from "../dist/index.mjs";

const require = createRequire(import.meta.url);
const cjsSdk = require("../dist/index.js");

describe("@sequential-ai/sdk", () => {
  let server;
  let baseURL;
  let pollCount = 0;

  before(async () => {
    server = http.createServer((req, res) => {
      if (req.headers.authorization !== "Bearer test-key") {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Unauthorized" }));
        return;
      }

      if (req.method === "POST" && req.url === "/tasks") {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
          const parsed = JSON.parse(body);
          res.writeHead(201, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              id: parsed.query === "fail" ? "task_fail" : "task_123",
              status: "PENDING",
              mode: parsed.mode,
            })
          );
        });
        return;
      }

      if (req.method === "GET" && req.url === "/tasks/task_123") {
        pollCount += 1;
        const status = pollCount >= 2 ? "COMPLETED" : "RUNNING";
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            id: "task_123",
            status,
            output: status === "COMPLETED" ? { type: "markdown", content: "Done" } : null,
          })
        );
        return;
      }

      if (req.method === "GET" && req.url === "/tasks/task_fail") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            id: "task_fail",
            status: "FAILED",
            output: { data: { message: "Boom" } },
          })
        );
        return;
      }

      if (req.method === "GET" && req.url === "/tasks") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify([{ id: "task_123", status: "COMPLETED" }]));
        return;
      }

      if (req.method === "POST" && req.url === "/tasks/task_123/cancel") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ id: "task_123", status: "FAILED" }));
        return;
      }

      if (req.method === "GET" && req.url === "/tasks/task_123/stream") {
        res.writeHead(200, { "Content-Type": "text/event-stream" });
        res.write("event: heartbeat\ndata: {}\n\n");
        res.write('id: 1\nevent: progress\ndata: {"step":"search"}\n\n');
        res.end();
        return;
      }

      res.writeHead(404);
      res.end();
    });

    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    baseURL = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it("exports both ESM and CJS clients", () => {
    assert.equal(SequentialAI, NamedSequentialAI);
    assert.equal(typeof cjsSdk.SequentialAI, "function");
    assert.equal(typeof cjsSdk.default, "function");
  });

  it("throws when apiKey is missing", () => {
    const prev = process.env.SEQUENTIAL_API_KEY;
    delete process.env.SEQUENTIAL_API_KEY;
    try {
      assert.throws(() => new SequentialAI(), /SEQUENTIAL_API_KEY/);
    } finally {
      if (prev !== undefined) process.env.SEQUENTIAL_API_KEY = prev;
    }
  });

  it("supports create, retrieve, list, cancel, stream, and run", async () => {
    pollCount = 0;
    const client = new SequentialAI({ apiKey: "test-key", baseURL, maxRetries: 0 });

    const created = await client.tasks.create({ query: "hello", mode: "FAST" });
    assert.equal(created.id, "task_123");
    assert.equal(created.status, "PENDING");

    const completed = await client.tasks.run({
      query: "hello",
      mode: "FAST",
      pollInterval: 10,
      timeout: 2000,
    });
    assert.equal(completed.status, "COMPLETED");
    assert.equal(completed.output.content, "Done");

    const list = await client.tasks.list();
    assert.equal(list.length, 1);

    const cancelled = await client.tasks.cancel("task_123");
    assert.equal(cancelled.status, "FAILED");

    const events = [];
    for await (const ev of client.tasks.stream("task_123")) {
      events.push(ev);
    }
    assert.deepEqual(events, [{ type: "progress", data: { step: "search" }, id: "1" }]);
  });

  it("throws typed errors for auth failure and failed tasks", async () => {
    const badClient = new SequentialAI({ apiKey: "wrong", baseURL, maxRetries: 0 });
    await assert.rejects(() => badClient.tasks.list(), AuthenticationError);

    const client = new SequentialAI({ apiKey: "test-key", baseURL, maxRetries: 0 });
    await assert.rejects(
      () => client.tasks.run({ query: "fail", mode: "FAST", pollInterval: 10 }),
      TaskFailedError
    );
  });
});
