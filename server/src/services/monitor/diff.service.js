const crypto = require("crypto");

/**
 * Produces deterministic canonical JSON string with sorted keys.
 */
function canonicalStringify(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map(canonicalStringify).join(",") + "]";
  }
  const keys = Object.keys(value).sort();
  return (
    "{" +
    keys
      .map((k) => JSON.stringify(k) + ":" + canonicalStringify(value[k]))
      .join(",") +
    "}"
  );
}

function computeContentHash(data) {
  const serialized = canonicalStringify(data ?? null);
  return crypto.createHash("sha256").update(serialized).digest("hex");
}

/**
 * Computes a field-level diff between two JSON objects/values.
 */
function computeDiff(prevData, nextData, prefix = "") {
  const added = {};
  const removed = {};
  const changed = {};

  if (prevData === nextData) {
    return { hasChanges: false, added, removed, changed };
  }

  if (
    prevData == null ||
    nextData == null ||
    typeof prevData !== "object" ||
    typeof nextData !== "object" ||
    Array.isArray(prevData) !== Array.isArray(nextData)
  ) {
    const key = prefix || "value";
    changed[key] = { from: prevData ?? null, to: nextData ?? null };
    return { hasChanges: true, added, removed, changed };
  }

  if (Array.isArray(prevData) && Array.isArray(nextData)) {
    if (canonicalStringify(prevData) !== canonicalStringify(nextData)) {
      const key = prefix || "items";
      changed[key] = { from: prevData, to: nextData };
      return { hasChanges: true, added, removed, changed };
    }
    return { hasChanges: false, added, removed, changed };
  }

  const allKeys = new Set([...Object.keys(prevData), ...Object.keys(nextData)]);
  for (const key of allKeys) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    const inPrev = Object.prototype.hasOwnProperty.call(prevData, key);
    const inNext = Object.prototype.hasOwnProperty.call(nextData, key);

    if (!inPrev && inNext) {
      added[fullKey] = nextData[key];
    } else if (inPrev && !inNext) {
      removed[fullKey] = prevData[key];
    } else {
      const sub = computeDiff(prevData[key], nextData[key], fullKey);
      Object.assign(added, sub.added);
      Object.assign(removed, sub.removed);
      Object.assign(changed, sub.changed);
    }
  }

  const hasChanges =
    Object.keys(added).length > 0 ||
    Object.keys(removed).length > 0 ||
    Object.keys(changed).length > 0;

  return { hasChanges, added, removed, changed };
}

function getByDotPath(obj, path) {
  if (!path || path === "$") return obj;
  const parts = String(path).replace(/^\$\.?/, "").split(".").filter(Boolean);
  let curr = obj;
  for (const p of parts) {
    if (curr == null) return undefined;
    curr = curr[p];
  }
  return curr;
}

/**
 * Evaluates alert rules against extracted data and diff.
 * Rules can be an array of { field, op, value } or { onChange: true }.
 */
function evaluateAlertRules(alertRules, nextData, diff, isInitialRun = false) {
  if (!alertRules) {
    return [];
  }

  const rules = Array.isArray(alertRules) ? alertRules : [alertRules];
  const matched = [];

  for (const rule of rules) {
    if (!rule || typeof rule !== "object") continue;

    if (rule.onChange && diff.hasChanges && !isInitialRun) {
      matched.push({ rule, reason: "Data changed" });
      continue;
    }

    if (!rule.field || !rule.op) continue;
    const actual = getByDotPath(nextData, rule.field);
    if (actual === undefined) continue;

    const op = String(rule.op).toLowerCase();
    const target = rule.value;
    let isMatch = false;

    switch (op) {
      case "eq":
        isMatch = actual === target || String(actual) === String(target);
        break;
      case "neq":
        isMatch = actual !== target && String(actual) !== String(target);
        break;
      case "gt":
        isMatch = Number(actual) > Number(target);
        break;
      case "gte":
        isMatch = Number(actual) >= Number(target);
        break;
      case "lt":
        isMatch = Number(actual) < Number(target);
        break;
      case "lte":
        isMatch = Number(actual) <= Number(target);
        break;
      case "contains":
        isMatch = String(actual).toLowerCase().includes(String(target).toLowerCase());
        break;
      case "regex":
        try {
          isMatch = new RegExp(String(target), "i").test(String(actual));
        } catch {
          isMatch = false;
        }
        break;
      case "changed":
        isMatch = !isInitialRun && Boolean(diff.changed[rule.field] || diff.added[rule.field]);
        break;
      default:
        break;
    }

    if (isMatch) {
      matched.push({
        rule,
        actual,
        reason: `${rule.field} ${op} ${target} (actual: ${actual})`,
      });
    }
  }

  return matched;
}

module.exports = {
  canonicalStringify,
  computeContentHash,
  computeDiff,
  evaluateAlertRules,
};
