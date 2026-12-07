/**
 * Shared JSON Server REST API Client & Cross-Portal Sync Utilities
 * All portals share db.json on JSON Server via Vite's /api proxy.
 */

const API_BASE = "/api";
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

export async function apiRequest(path, { method = "GET", body, signal } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    cache: "no-store",
    signal,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(errorText || `API request failed (${response.status})`);
  }

  if (response.status === 204) return null;
  return response.json();
}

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
  const query = buildQuery({ ...params, _: Date.now() });
  return apiRequest(`/${resource}${query}`, options);
}

export async function patchResource(resource, id, updates, syncEntity = resource) {
  const result = await apiRequest(
    `/${resource}/${encodeURIComponent(id)}`,
    { method: "PATCH", body: updates }
  );
  broadcastDataSync(syncEntity, { id, updates });
  return result;
}

export async function postResource(resource, payload, syncEntity = resource) {
  const result = await apiRequest(`/${resource}`, {
    method: "POST",
    body: payload,
  });
  broadcastDataSync(syncEntity, { id: result?.id, payload: result });
  return result;
}

/**
 * Shared messaging helpers reusing the db.json /messages collection.
 */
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
