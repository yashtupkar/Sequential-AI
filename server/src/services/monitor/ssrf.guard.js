const dns = require("dns").promises;
const net = require("net");

/**
 * Checks if an IPv4 or IPv6 address belongs to a private, loopback, or link-local range.
 * @param {string} ip
 * @returns {boolean}
 */
function isPrivateIp(ip) {
  if (!ip) return true;

  // Strip IPv6 zone index if present
  const cleanIp = ip.split("%")[0].toLowerCase();

  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (net.isIPv6(cleanIp)) {
    if (cleanIp === "::1" || cleanIp === "::") return true;
    if (cleanIp.startsWith("fe80:")) return true; // Link-local
    if (cleanIp.startsWith("fc") || cleanIp.startsWith("fd")) return true; // Unique local
    if (cleanIp.startsWith("::ffff:")) {
      return isPrivateIp(cleanIp.replace("::ffff:", ""));
    }
    return false;
  }

  return true;
}

/**
 * Validates that a target URL is HTTP/HTTPS and does not resolve to a private/internal IP.
 * @param {string} rawUrl
 * @param {object} [options]
 * @param {boolean} [options.allowPrivate] - Override for local testing only.
 * @param {function} [options.lookup] - Custom DNS lookup for testing.
 * @returns {Promise<URL>}
 */
async function validateTargetUrl(rawUrl, options = {}) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    const err = new Error("A valid target URL is required");
    err.status = 400;
    err.code = "INVALID_URL";
    throw err;
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    const err = new Error("Malformed URL");
    err.status = 400;
    err.code = "INVALID_URL";
    throw err;
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    const err = new Error("Only http and https URLs are supported");
    err.status = 400;
    err.code = "UNSUPPORTED_PROTOCOL";
    throw err;
  }

  const allowPrivate =
    options.allowPrivate ?? process.env.MONITOR_ALLOW_PRIVATE_URLS === "true";
  if (allowPrivate) {
    return parsed;
  }

  const hostname = parsed.hostname;
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local")
  ) {
    const err = new Error("Access to local hostnames is blocked");
    err.status = 400;
    err.code = "SSRF_BLOCKED";
    throw err;
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      const err = new Error("Access to private or loopback IP addresses is blocked");
      err.status = 400;
      err.code = "SSRF_BLOCKED";
      throw err;
    }
    return parsed;
  }

  const lookupFn = options.lookup || dns.lookup;
  let records;
  try {
    records = await lookupFn(hostname, { all: true });
  } catch {
    const err = new Error(`Could not resolve hostname: ${hostname}`);
    err.status = 400;
    err.code = "DNS_RESOLUTION_FAILED";
    throw err;
  }

  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      const err = new Error(`Target hostname resolved to a blocked private IP (${rec.address})`);
      err.status = 400;
      err.code = "SSRF_BLOCKED";
      throw err;
    }
  }

  return parsed;
}

module.exports = {
  isPrivateIp,
  validateTargetUrl,
};
