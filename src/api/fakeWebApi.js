/**
 * In-Browser Fake REST API Adapter (Vercel / Static Hosting Support)
 * Seeds a shared localStorage database once from /db.json and supports
 * GET, POST, PATCH, PUT, and DELETE across Manager, Driver, and Auditor portals.
 */

export const FAKE_DB_STORAGE_KEY = "cryoguard_fake_db_v1";
const SEED_URL = "/db.json";
const SYNC_CHANNEL_NAME = "cryoguard_sync_channel";
const SYNC_STORAGE_KEY = "cryoguard_last_mutation";

let memoryDbFallback = null;
let seedPromise = null;
let mutationQueue = Promise.resolve();
let remoteApiAvailable = null; // null = unknown, true = json-server up, false = use fake API

function isLocalhost() {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
}

function notifySync(entity, payload = {}) {
  const detail = { entity, payload, timestamp: Date.now() };
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage(detail);
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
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

function readRawStore() {
  try {
    const raw = localStorage.getItem(FAKE_DB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
    return null;
  } catch {
    return memoryDbFallback;
  }
}

function writeRawStore(db) {
  memoryDbFallback = db;
  try {
    localStorage.setItem(FAKE_DB_STORAGE_KEY, JSON.stringify(db));
  } catch (err) {
    console.warn("[CryoGuard FakeAPI] localStorage write failed, using in-memory store:", err?.message);
  }
}

function migrateStoredAccountData(db) {
  let changed = false;
  const companyEmailById = {
    "MCPE-001": "mcpe@gmail.com", "PBD-002": "pbd@yahoo.com", "DFDC-003": "dfdc@outlook.com",
    "CGHP-004": "cghp@gmail.com", "AFF-005": "aff@yahoo.com", "SVL-006": "svl@outlook.com",
    "HDPU-007": "hdpu@gmail.com", "BFFP-008": "bffp@yahoo.com", "JFFS-009": "jffs@outlook.com",
    "LPCC-010": "lpcc@gmail.com", "IDC-011": "idc@yahoo.com", "NFPC-012": "nfpc@outlook.com",
    "CMP-MXGG01RR": "ff@gmail.com", "CMP-MXGGD8XW": "ffu@yahoo.com",
  };
  const facilityEmailById = {
    "HSP-KUM-001": "kh@gmail.com", "HSP-AIM-002": "aiims@yahoo.com", "HSP-CITY-003": "citycare@outlook.com",
    "FAC-PUN-001": "pffd@gmail.com", "FAC-HYD-002": "hvcc@yahoo.com", "FAC-NAG-003": "ndpc@outlook.com",
    "FAC-AHM-004": "afpd@gmail.com", "FAC-LKO-005": "lffd@yahoo.com", "FAC-BLR-006": "bdcs@outlook.com",
    "FAC-MUM-007": "mfpc@gmail.com", "FAC-SUR-008": "sffd@yahoo.com", "FAC-IDR-009": "ivcs@outlook.com",
    "FAC-CHD-010": "cdcc@gmail.com", "FAC-JAI-011": "jfpd@yahoo.com",
  };
  const visit = (value) => {
    if (Array.isArray(value)) {
      for (let index = 0; index < value.length; index += 1) {
        const item = value[index];
        if (typeof item === "string" && item.includes("@cryoguard.demo")) {
          value[index] = item.replaceAll("@cryoguard.demo", "@example.com");
          changed = true;
        } else {
          visit(item);
        }
      }
    } else if (value && typeof value === "object") {
      for (const [key, item] of Object.entries(value)) {
        if (typeof item === "string" && item.includes("@cryoguard.demo")) {
          value[key] = item.replaceAll("@cryoguard.demo", "@example.com");
          changed = true;
        } else {
          visit(item);
        }
      }
    }
  };
  visit(db);

  for (const collection of ["users", "companyManagers", "myProfile"]) {
    for (const record of db[collection] || []) {
      if (["Manager", "Company Manager"].includes(record.role) && record.companyId) {
        if (record.managerId) {
          delete record.managerId;
          changed = true;
        }
        if (record.accountId !== record.companyId) {
          record.accountId = record.companyId;
          changed = true;
        }
        const organizationEmail = companyEmailById[record.companyId];
        if (organizationEmail && record.email !== organizationEmail) {
          record.email = organizationEmail;
          changed = true;
        }
        if (record.id === "cmgr-001" || record.userId === "cmgr-001") {
          if (record.email !== "mcpe@gmail.com") {
            record.email = "mcpe@gmail.com";
            changed = true;
          }
          if (collection === "companyManagers" && record.aliasEmails) {
            delete record.aliasEmails;
            changed = true;
          }
        }
      }
    }
  }

  for (const collection of ["companies", "sources", "settings"]) {
    for (const record of db[collection] || []) {
      if (record.managerId) {
        record.companyManagerId = record.managerId;
        delete record.managerId;
        changed = true;
      }
      if (collection === "companies" && record.id) {
        if (record.accountId !== record.id) {
          record.accountId = record.id;
          changed = true;
        }
        if (companyEmailById[record.id] && record.email !== companyEmailById[record.id]) {
          record.email = companyEmailById[record.id];
          changed = true;
        }
      }
    }
  }

  for (const auditor of db.users || []) {
    const organizationEmail = facilityEmailById[auditor.facilityId];
    if (auditor.role === "Auditor" && organizationEmail && auditor.email !== organizationEmail) {
      auditor.email = organizationEmail;
      changed = true;
    }
  }
  for (const facility of db.facilities || []) {
    if (facilityEmailById[facility.id] && facility.email !== facilityEmailById[facility.id]) {
      facility.email = facilityEmailById[facility.id];
      changed = true;
    }
  }

  const drivers = (db.users || []).filter((user) => ["worker", "driver"].includes(String(user.role || "").toLowerCase()));
  const driverIdMap = new Map();
  const usedIdsByCompany = new Map();
  for (const driver of drivers) {
    const companyId = String(driver.companyId || "CG-001").toUpperCase();
    const prefix = `DR-${companyId}-`;
    const id = String(driver.id || "").toUpperCase();
    if (id.startsWith(prefix) && /^\d{2,}$/.test(id.slice(prefix.length))) {
      if (!usedIdsByCompany.has(companyId)) usedIdsByCompany.set(companyId, new Set());
      usedIdsByCompany.get(companyId).add(id);
      if (driver.id !== id) {
        driverIdMap.set(String(driver.id), id);
        driver.id = id;
        changed = true;
      }
    }
  }
  for (const driver of drivers) {
    const companyId = String(driver.companyId || "CG-001").toUpperCase();
    const prefix = `DR-${companyId}-`;
    const id = String(driver.id || "").toUpperCase();
    const alreadyMigrated = id.startsWith(prefix) && /^\d{2,}$/.test(id.slice(prefix.length));
    let nextId = id;
    if (!alreadyMigrated) {
      const usedIds = usedIdsByCompany.get(companyId) || new Set();
      let sequence = 1;
      do {
        nextId = `${prefix}${String(sequence).padStart(2, "0")}`;
        sequence += 1;
      } while (usedIds.has(nextId));
      usedIds.add(nextId);
      usedIdsByCompany.set(companyId, usedIds);
      if (driver.id) driverIdMap.set(String(driver.id), nextId);
      driver.id = nextId;
      changed = true;
    }
    if (driver.role !== "Driver") {
      driver.role = "Driver";
      changed = true;
    }
    if (driver.accountId !== driver.id) {
      driver.accountId = driver.id;
      changed = true;
    }
  }
  if (driverIdMap.size) {
    const replaceReferences = (value) => {
      if (Array.isArray(value)) {
        for (let index = 0; index < value.length; index += 1) {
          if (typeof value[index] === "string" && driverIdMap.has(value[index])) {
            value[index] = driverIdMap.get(value[index]);
            changed = true;
          } else {
            replaceReferences(value[index]);
          }
        }
      } else if (value && typeof value === "object") {
        for (const [key, item] of Object.entries(value)) {
          if (typeof item === "string" && driverIdMap.has(item)) {
            value[key] = driverIdMap.get(item);
            changed = true;
          } else {
            replaceReferences(item);
          }
        }
      }
    };
    replaceReferences(db);

    try {
      const session = JSON.parse(localStorage.getItem("cryoguard_demo_session") || "null");
      const oldId = session?.user?.id;
      if (oldId && driverIdMap.has(oldId)) {
        const newId = driverIdMap.get(oldId);
        const updatedSession = {
          ...session,
          accountId: newId,
          user: { ...session.user, id: newId, accountId: newId, role: "Driver" },
        };
        localStorage.setItem("cryoguard_demo_session", JSON.stringify(updatedSession));
        localStorage.setItem("cryoguard_token", `demo-token:${newId}:company:${session.user.companyId || ""}`);
      }
    } catch {
      // Keep the existing session if local storage is unavailable.
    }
  }

  return changed;
}

async function fetchSeedData() {
  const response = await fetch(`${SEED_URL}?_=${Date.now()}`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to load seed database (${response.status})`);
  }
  const data = await response.json();
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid seed database format in /db.json");
  }
  return data;
}

/**
 * Ensures the shared localStorage DB is initialized from /db.json.
 * Never overwrites existing user data on normal startup.
 */
export async function ensureFakeDbSeeded() {
  const existing = readRawStore();
  if (existing) {
    if (migrateStoredAccountData(existing)) writeRawStore(existing);
    memoryDbFallback = existing;
    return existing;
  }

  if (!seedPromise) {
    seedPromise = fetchSeedData()
      .then((seed) => {
        // Double-check in case another tab seeded while we were fetching
        const concurrent = readRawStore();
        if (concurrent) return concurrent;
        writeRawStore(seed);
        return seed;
      })
      .finally(() => {
        seedPromise = null;
      });
  }

  return seedPromise;
}

/**
 * Restores the shared localStorage database back to the original /db.json seed.
 */
export async function resetFakeDatabase() {
  const seed = await fetchSeedData();
  writeRawStore(seed);
  notifySync("all", { reset: true });
  return seed;
}

function parseRoute(path) {
  const url = new URL(path, "http://cryoguard.local");
  const segments = url.pathname.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);
  return {
    resource: segments[0] || "",
    id: segments[1] !== undefined ? decodeURIComponent(segments[1]) : null,
    searchParams: url.searchParams,
  };
}

function applyQueryParams(rows, searchParams) {
  let result = [...rows];

  for (const [key, value] of searchParams.entries()) {
    if (key === "_" || key === "_sort" || key === "_order" || key === "_limit" || key === "_page") {
      continue;
    }
    if (value === "" || value === undefined || value === null) continue;
    result = result.filter((item) => {
      if (!item || typeof item !== "object") return false;
      const fieldVal = item[key];
      if (fieldVal === undefined || fieldVal === null) return false;
      return String(fieldVal) === String(value);
    });
  }

  const sortKey = searchParams.get("_sort");
  if (sortKey) {
    const order = String(searchParams.get("_order") || "asc").toLowerCase() === "desc" ? -1 : 1;
    result.sort((a, b) => {
      const av = a?.[sortKey];
      const bv = b?.[sortKey];
      if (av === bv) return 0;
      if (av === undefined || av === null) return 1;
      if (bv === undefined || bv === null) return -1;
      return av > bv ? order : -order;
    });
  }

  const limit = Number(searchParams.get("_limit"));
  if (Number.isFinite(limit) && limit > 0) {
    result = result.slice(0, limit);
  }

  return result;
}

function parseBody(body) {
  if (body === undefined || body === null) return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      throw new Error("Invalid JSON request body.");
    }
  }
  return body;
}

function enqueueMutation(task) {
  const run = mutationQueue.then(task, task);
  mutationQueue = run.catch(() => {});
  return run;
}

/**
 * Executes a REST request against the shared localStorage Fake Web API.
 */
export async function fakeApiRequest(path, { method = "GET", body } = {}) {
  const verb = String(method || "GET").toUpperCase();
  const { resource, id, searchParams } = parseRoute(path);

  if (!resource) {
    throw new Error("API resource path is required.");
  }

  await ensureFakeDbSeeded();

  if (verb === "GET") {
    const db = readRawStore() || memoryDbFallback || {};
    const collection = db[resource];
    if (collection === undefined) {
      throw new Error(`Resource "${resource}" not found (404).`);
    }
    if (!Array.isArray(collection)) {
      return collection;
    }
    if (id !== null) {
      const item = collection.find((entry) => String(entry?.id) === String(id));
      if (!item) {
        throw new Error(`${resource}/${id} not found (404).`);
      }
      return { ...item };
    }
    return applyQueryParams(collection, searchParams);
  }

  return enqueueMutation(async () => {
    const db = readRawStore() || memoryDbFallback || (await ensureFakeDbSeeded());
    const collection = db[resource];
    const payload = parseBody(body);

    if (verb === "POST") {
      if (collection !== undefined && !Array.isArray(collection)) {
        throw new Error(`Cannot POST to non-collection resource "${resource}".`);
      }
      const list = Array.isArray(collection) ? [...collection] : [];
      const nextId =
        payload.id !== undefined && payload.id !== null && String(payload.id).trim() !== ""
          ? payload.id
          : `${resource.slice(0, 3).toUpperCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      if (list.some((entry) => String(entry?.id) === String(nextId))) {
        throw new Error(`Duplicate ID "${nextId}" in "${resource}" (409).`);
      }

      const created = { ...payload, id: nextId };
      list.push(created);
      writeRawStore({ ...db, [resource]: list });
      notifySync(resource, { id: created.id, payload: created });
      return created;
    }

    if (verb === "PATCH" || verb === "PUT") {
      if (!Array.isArray(collection)) {
        if (collection && typeof collection === "object" && id === null) {
          const updatedObj = verb === "PUT" ? { ...payload } : { ...collection, ...payload };
          writeRawStore({ ...db, [resource]: updatedObj });
          notifySync(resource, { updates: payload });
          return updatedObj;
        }
        throw new Error(`Resource "${resource}" not found (404).`);
      }
      if (id === null) {
        throw new Error(`Missing record ID for ${verb} /${resource}.`);
      }
      const idx = collection.findIndex((entry) => String(entry?.id) === String(id));
      if (idx === -1) {
        throw new Error(`${resource}/${id} not found (404).`);
      }
      const existing = collection[idx];
      const updated =
        verb === "PUT"
          ? { ...payload, id: existing.id }
          : { ...existing, ...payload, id: existing.id };
      const nextList = [...collection];
      nextList[idx] = updated;
      writeRawStore({ ...db, [resource]: nextList });
      notifySync(resource, { id: existing.id, updates: payload });
      return updated;
    }

    if (verb === "DELETE") {
      if (!Array.isArray(collection)) {
        throw new Error(`Resource "${resource}" not found (404).`);
      }
      if (id === null) {
        throw new Error(`Missing record ID for DELETE /${resource}.`);
      }
      const idx = collection.findIndex((entry) => String(entry?.id) === String(id));
      if (idx === -1) {
        throw new Error(`${resource}/${id} not found (404).`);
      }
      const nextList = collection.filter((_, i) => i !== idx);
      writeRawStore({ ...db, [resource]: nextList });
      notifySync(resource, { id, deleted: true });
      return null;
    }

    throw new Error(`Unsupported HTTP method "${verb}".`);
  });
}

/**
 * Smart request router:
 * - On localhost, uses json-server (/api) if running; falls back to Fake Web API if unreachable.
 * - On Vercel / production hosts, uses Fake Web API directly.
 */
export async function smartApiRequest(path, { method = "GET", body, signal, headers } = {}) {
  const useRemote = isLocalhost() && remoteApiAvailable !== false;

  if (useRemote) {
    try {
      const response = await fetch(`/api${path}`, {
        method,
        cache: "no-store",
        signal,
        headers: {
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...headers,
        },
        ...(body !== undefined
          ? { body: typeof body === "string" ? body : JSON.stringify(body) }
          : {}),
      });

      const contentType = response.headers.get("content-type") || "";
      const isJsonResponse = contentType.includes("application/json") || response.status === 204;

      // In vite preview without json-server, /api/* can return 404 HTML
      if (response.status === 404 && !isJsonResponse) {
        remoteApiAvailable = false;
        return fakeApiRequest(path, { method, body });
      }
      if (response.status >= 502 && response.status <= 504) {
        remoteApiAvailable = false;
        return fakeApiRequest(path, { method, body });
      }

      remoteApiAvailable = true;

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        throw new Error(errorText || `API request failed (${response.status})`);
      }

      if (response.status === 204) return null;
      return response.json();
    } catch (err) {
      if (err?.name === "AbortError") throw err;
      // Network failure (json-server not running) -> switch to Fake Web API
      if (remoteApiAvailable === null || err instanceof TypeError) {
        remoteApiAvailable = false;
        return fakeApiRequest(path, { method, body });
      }
      throw err;
    }
  }

  return fakeApiRequest(path, { method, body });
}

export function isUsingFakeApi() {
  return !isLocalhost() || remoteApiAvailable === false;
}
