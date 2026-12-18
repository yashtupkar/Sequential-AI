const crypto = require("crypto");

/**
 * Signs a webhook payload with HMAC-SHA256.
 */
function signWebhookPayload(secret, timestamp, bodyString) {
  const signedContent = `${timestamp}.${bodyString}`;
  const signature = crypto
    .createHmac("sha256", secret || "")
    .update(signedContent)
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

module.exports = { signWebhookPayload };
