import {
  apiRequest,
  fetchCollection,
  patchResource,
  postResource,
  buildQuery,
  broadcastDataSync,
  subscribeToDataSync,
  resetDemoDatabase,
  isUsingFakeApi,
  fetchConversationMessages,
  sendDirectMessage,
} from "../api/cryoApi.js";
import { getDemoScope, getToken, setToken, clearToken } from "./auth.js";

/**
 * Unified API Service
 * Provides a consistent interface for all portals while allowing portal-specific extensions.
 */

// Re-export core API functions
export {
  apiRequest,
  fetchCollection,
  patchResource,
  postResource,
  buildQuery,
  broadcastDataSync,
  subscribeToDataSync,
  resetDemoDatabase,
  isUsingFakeApi,
  fetchConversationMessages,
  sendDirectMessage,
  getDemoScope,
  getToken,
  setToken,
  clearToken,
};

/**
 * Common API error class
 */
export class ApiError extends Error {
  constructor(message, status, originalError) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.originalError = originalError;
  }
}

/**
 * Wrapper for API calls with standardized error handling
 */
export async function safeApiCall(apiCall, options = {}) {
  const { showToast, fallbackValue = null } = options;
  try {
    return await apiCall();
  } catch (error) {
    const message = error?.message || "An unexpected error occurred";
    if (showToast) {
      showToast({
        type: "error",
        title: "Operation Failed",
        message,
      });
    }
    return fallbackValue;
  }
}

/**
 * Pagination helper for API calls
 */
export function buildPaginationParams(page = 1, limit = 20, sort = null, order = "asc") {
  const params = { _page: page, _limit: limit };
  if (sort) {
    params._sort = sort;
    params._order = order;
  }
  return params;
}

/**
 * Filter params builder
 */
export function buildFilterParams(filters = {}) {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "All") {
      params[key] = value;
    }
  });
  return params;
}

/**
 * Search params builder
 */
export function buildSearchParams(query, fields = []) {
  if (!query?.trim()) return {};
  return fields.length > 0 ? { q: query.trim() } : { q: query.trim() };
}

/**
 * Portal-specific API extensions
 * Each portal can extend this base with their specific endpoints
 */
export function createPortalApi(portalType) {
  const baseApi = {
    // Auth
    login: (credentials) => apiRequest("/auth/login", { method: "POST", body: credentials }),
    me: () => apiRequest("/auth/me"),
    logout: () => {
      clearToken();
      localStorage.removeItem(SESSION_KEY);
    },

    // Common resources
    shipments: (params = {}) => fetchCollection("shipments", params),
    vehicles: (params = {}) => fetchCollection("vehicles", params),
    users: (params = {}) => fetchCollection("users", params),
    alerts: (params = {}) => fetchCollection("alerts", params),
    reports: (params = {}) => fetchCollection("reports", params),
    facilities: (params = {}) => fetchCollection("facilities", params),
    companies: (params = {}) => fetchCollection("companies", params),
    temperatureReadings: (params = {}) => fetchCollection("temperatureReadings", params),
    inventoryItems: (params = {}) => fetchCollection("inventoryItems", params),
    storageUnits: (params = {}) => fetchCollection("storageUnits", params),
    assignments: (params = {}) => fetchCollection("assignments", params),
    messages: (params = {}) => fetchCollection("messages", params),
    cargoTypes: (params = {}) => fetchCollection("cargoTypes", params),
    locations: (params = {}) => fetchCollection("locations", params),
    sources: (params = {}) => fetchCollection("sources", params),
    companyManagers: (params = {}) => fetchCollection("companyManagers", params),
    settings: (params = {}) => fetchCollection("settings", params),
    myProfile: (params = {}) => fetchCollection("myProfile", params),

    // Mutations
    createShipment: (data) => postResource("shipments", data),
    updateShipment: (id, data) => patchResource("shipments", id, data),
    createVehicle: (data) => postResource("vehicles", data),
    updateVehicle: (id, data) => patchResource("vehicles", id, data),
    createUser: (data) => postResource("users", data),
    updateUser: (id, data) => patchResource("users", id, data),
    deleteUser: (id) => apiRequest(`/users/${encodeURIComponent(id)}`, { method: "DELETE" }),
    createAlert: (data) => postResource("alerts", data),
    resolveAlert: (id) => patchResource("alerts", id, { resolved: true, status: "resolved" }),
    createReport: (data) => postResource("reports", data),
    updateReport: (id, data) => patchResource("reports", id, data),
    createAssignment: (data) => postResource("assignments", data),
    updateAssignment: (id, data) => patchResource("assignments", id, data),
    sendMessage: (data) => postResource("messages", data),
    createInventoryItem: (data) => postResource("inventoryItems", data),
    updateInventoryItem: (id, data) => patchResource("inventoryItems", id, data),
    updateMyProfile: (id, data) => patchResource("myProfile", id, data),
  };

  // Portal-specific extensions
  switch (portalType) {
    case "manager":
      return {
        ...baseApi,
        dashboardSummary: () => apiRequest("/dashboard/summary"),
        options: () => apiRequest("/options"),
        portalOptions: () => apiRequest("/portal-options"),
        destinationAuditors: () => apiRequest("/destination-auditors"),
        vehicleTelemetry: (vehicleId, limit = 40) =>
          apiRequest(`/vehicles/${encodeURIComponent(vehicleId)}/telemetry?limit=${limit}`),
        createShipment: (data) => apiRequest("/shipments/create", { method: "POST", body: data }),
        reviewAlert: (id, reviewStatus) =>
          apiRequest(`/alerts/${encodeURIComponent(id)}/review`, { method: "PATCH", body: { reviewStatus } }),
        updateSettings: (data) => apiRequest("/settings", { method: "PUT", body: data }),
        getSettings: () => apiRequest("/settings"),
        aiOverview: () => apiRequest("/ai/overview"),
      };

    case "auditor":
      return {
        ...baseApi,
        // Auditor-specific endpoints would go here
        // Most use the shared cryoApi directly
      };

    case "worker":
      return {
        ...baseApi,
        // Worker-specific endpoints would go here
        // Most use the WorkerContext with shared cryoApi
      };

    default:
      return baseApi;
  }
}

// Default export for backward compatibility
export const api = createPortalApi("manager");