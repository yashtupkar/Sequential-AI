const { Worker } = require("bullmq");
const { connection } = require("./monitor.queue");
const { validateTargetUrl } = require("../services/monitor/ssrf.guard");
const { signWebhookPayload } = require("../services/monitor/webhook.signer");

async function deliverWebhook(data, options = {}) {
  const { webhookUrl, webhookSecret, eventType, payload } = data;
  const fetchFn = options.fetch || globalThis.fetch;

  await validateTargetUrl(webhookUrl, options.ssrfOptions);

  const timestamp = Math.floor(Date.now() / 1000);
  const bodyString = JSON.stringify(payload);
  const headers = {
    "Content-Type": "application/json",
    "User-Agent": "Sequential-Webhook/1.0",
    "X-Sequential-Event": eventType,
  };

  if (webhookSecret) {
    headers["X-Sequential-Signature"] = signWebhookPayload(
      webhookSecret,
      timestamp,
      bodyString
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  let response;
  try {
    response = await fetchFn(webhookUrl, {
      method: "POST",
      headers,
      body: bodyString,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    throw new Error(`Webhook delivery failed with HTTP ${response.status}`);
  }

  return { statusCode: response.status, delivered: true };
}

const webhookWorker = new Worker(
  "webhookQueue",
  async (job) => {
    return await deliverWebhook(job.data);
  },
  {
    connection,
    concurrency: 10,
  }
);

webhookWorker.on("failed", (job, err) => {
  console.error(`[WebhookWorker] Job ${job?.id} failed:`, err.message);
});

module.exports = {
  webhookWorker,
  deliverWebhook,
  signWebhookPayload,
};
