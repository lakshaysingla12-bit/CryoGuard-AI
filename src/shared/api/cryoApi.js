/**
 * Shared JSON Server REST API Client & Cross-Portal Sync Utilities
 * Supports retry for idempotent GET requests and automatic fallback to fakeWebApi.
 */

import {
  smartApiRequest,
  resetFakeDatabase,
  isUsingFakeApi,
} from "./fakeWebApi.js";

const SYNC_CHANNEL_NAME = "cryoguard_sync_channel";
const SYNC_STORAGE_KEY = "cryoguard_last_mutation";

let syncChannel = null;
try {
  if (typeof BroadcastChannel !== "undefined") {
    syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
  }
} catch {
  syncChannel = null;
}

function waitWithSignal(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export function broadcastDataSync(entity, payload = {}) {
  const detail = { entity, payload, timestamp: Date.now() };
  try {
    syncChannel?.postMessage(detail);
  } catch {
    // Ignore BroadcastChannel errors in restricted contexts
  }
  try {
    localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(detail));
  } catch {
    // Ignore storage quota errors
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("cryoguard-data-sync", { detail }));
  }
}

export function subscribeToDataSync(callback) {
  const handleChannel = (event) => callback(event.data);
  const handleStorage = (event) => {
    if (event.key === SYNC_STORAGE_KEY && event.newValue) {
      try {
        callback(JSON.parse(event.newValue));
      } catch {
        callback({ entity: "all", timestamp: Date.now() });
      }
    }
  };
  const handleLocal = (event) => callback(event.detail);

  syncChannel?.addEventListener("message", handleChannel);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
    window.addEventListener("cryoguard-data-sync", handleLocal);
  }

  return () => {
    syncChannel?.removeEventListener("message", handleChannel);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("cryoguard-data-sync", handleLocal);
    }
  };
}

export async function apiRequest(path, { method = "GET", body, signal, retries } = {}) {
  // Defensive: ensure path is a string
  if (typeof path !== "string") {
    console.error("[apiRequest] Invalid path type:", typeof path, path);
    throw new Error(`apiRequest expects a string path, got ${typeof path}`);
  }
  
  const verb = String(method || "GET").toUpperCase();
  const maxRetries = typeof retries === "number" ? retries : verb === "GET" ? 1 : 0;
  let attempt = 0;

  while (true) {
    try {
      return await smartApiRequest(path, { method: verb, body, signal });
    } catch (err) {
      if (err?.name === "AbortError" || signal?.aborted) throw err;
      const nonRetryable = err?.status && err.status >= 400 && err.status < 500;
      if (attempt >= maxRetries || nonRetryable) throw err;
      attempt += 1;
      await waitWithSignal(200 * attempt, signal);
    }
  }
}

export async function resetDemoDatabase() {
  return resetFakeDatabase();
}

export { isUsingFakeApi };

export function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function fetchCollection(resource, params = {}, options = {}) {
  if (typeof resource !== "string") {
    console.error("[fetchCollection] Invalid resource type:", typeof resource, resource);
    throw new Error(`fetchCollection expects a string resource, got ${typeof resource}`);
  }
  const query = buildQuery({ ...params, _: Date.now() });
  return apiRequest(`/${resource}${query}`, options);
}

export async function patchResource(resource, id, updates, syncEntity = resource) {
  if (typeof resource !== "string") {
    console.error("[patchResource] Invalid resource type:", typeof resource, resource);
    throw new Error(`patchResource expects a string resource, got ${typeof resource}`);
  }
  const result = await apiRequest(
    `/${resource}/${encodeURIComponent(id)}`,
    { method: "PATCH", body: updates }
  );
  broadcastDataSync(syncEntity, { id, updates });
  return result;
}

export async function postResource(resource, payload, syncEntity = resource) {
  if (typeof resource !== "string") {
    console.error("[postResource] Invalid resource type:", typeof resource, resource);
    throw new Error(`postResource expects a string resource, got ${typeof resource}`);
  }
  const result = await apiRequest(`/${resource}`, {
    method: "POST",
    body: payload,
  });
  broadcastDataSync(syncEntity, { id: result?.id, payload: result });
  return result;
}

export async function fetchConversationMessages({ workerId, facilityId, companyId } = {}) {
  const params = {};
  if (workerId) params.workerId = workerId;
  const rows = await fetchCollection("messages", params);
  return (Array.isArray(rows) ? rows : [])
    .filter((msg) => msg.type !== "worker_problem_report")
    .filter((msg) => !workerId || msg.workerId === workerId || msg.toUserId === workerId || msg.fromUserId === workerId)
    .filter((msg) => !facilityId || !msg.facilityId || msg.facilityId === facilityId)
    .filter((msg) => !companyId || !msg.companyId || msg.companyId === companyId)
    .sort((a, b) => new Date(a.sentAt || 0) - new Date(b.sentAt || 0));
}

export async function sendDirectMessage({
  workerId,
  toUserId,
  fromUserId,
  fromName,
  fromRole = "Auditor",
  auditorId = "",
  facilityId = "",
  facilityName = "",
  companyId = "",
  companyName = "",
  shipmentId = "",
  message,
}) {
  const text = String(message || "").trim();
  if (!text) throw new Error("Message cannot be empty.");
  if (!workerId) throw new Error("Target driver ID is required.");
  if (!fromUserId) throw new Error("Sender ID is required.");

  const payload = {
    id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    workerId,
    toUserId: toUserId || workerId,
    fromUserId,
    fromName: fromName || "CryoGuard User",
    fromRole,
    auditorId,
    facilityId,
    facilityName,
    companyId,
    companyName,
    shipmentId,
    message: text,
    sentAt: new Date().toISOString(),
    read: false,
  };

  return postResource("messages", payload, "messages");
}
