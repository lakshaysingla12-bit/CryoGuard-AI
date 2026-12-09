import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { broadcastDataSync } from "../../../../src/api/cryoApi.js";
import { smartApiRequest } from "../../../../src/api/fakeWebApi.js";

function renderTable(doc, options) {
  if (typeof autoTable === "function") {
    autoTable(doc, options);
  } else if (autoTable && typeof autoTable.default === "function") {
    autoTable.default(doc, options);
  } else if (typeof doc.autoTable === "function") {
    doc.autoTable(options);
  }
}

const TOKEN_KEY = "cryoguard_token";
const LEGACY_COMPANY_IDS = {
  "CMP-MUM-001": "MCPE-001", "CMP-PUN-002": "PBD-002", "CMP-DEL-003": "DFDC-003",
  "CMP-CHD-004": "CGHP-004", "CMP-AHM-005": "AFF-005", "CMP-SUR-006": "SVL-006",
  "CMP-HYD-007": "HDPU-007", "CMP-BLR-008": "BFFP-008", "CMP-JAI-009": "JFFS-009",
  "CMP-LKO-010": "LPCC-010", "CMP-IDR-011": "IDC-011", "CMP-NAG-012": "NFPC-012",
};

const canonicalCompanyId = (id) => LEGACY_COMPANY_IDS[id] || id;

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

async function request(path, options = {}) {
  return smartApiRequest(path, {
    method: options.method || "GET",
    body: options.body,
    signal: options.signal,
    headers: options.headers,
  });
}

function getDemoScope() {
  const token = getToken();
  if (!token?.startsWith("demo-token:")) return null;
  const parts = token.split(":");
  if (parts[2] === "company" || parts[2] === "facility") return { type: parts[2], id: parts[2] === "company" ? canonicalCompanyId(parts[3]) : parts[3] || null, userId: parts[1] };
  // Accept tokens issued by the earlier hospital-only demo.
  if (parts[2] && parts[2] !== "global") return { type: "facility", id: parts[2], userId: parts[1] };
  return null;
}

function matchesScope(row, scope) {
  if (!scope) return true;
  if (scope.type === "company") return row.companyId === scope.id;
  return (row.facilityId || row.hospitalId) === scope.id;
}

const isDriver = (role) => ["driver", "worker"].includes(String(role || "").toLowerCase());

export async function api(path, { method = "GET", body } = {}) {
  const url = new URL(path, window.location.origin);
  const route = url.pathname;
  const params = url.searchParams;
  const verb = method.toUpperCase();

  if (route === "/auth/login" && verb === "POST") {
    const users = await request("/users");
    if (body?.companyManagerId || body?.companyId) {
      const managers = await request("/companyManagers");
      const companies = await request("/companies");
      const manager = managers.find((entry) => entry.id === body.companyManagerId)
        || managers.find((entry) => entry.accountId === body.companyManagerId)
        || managers.find((entry) => entry.companyId === canonicalCompanyId(body.companyId));
      const company = companies.find((entry) => entry.id === (manager?.companyId || canonicalCompanyId(body.companyId)));
      if (!manager || !company) throw new Error("Company manager ID not found.");
      const { managerId: _legacyManagerId, ...managerRecord } = manager;
      const user = { ...managerRecord, accountId: manager.companyId || manager.accountId || manager.id, role: "Manager", accountType: "Company Manager", companyId: company.id, companyName: company.name };
      const token = `demo-token:${manager.id}:company:${company.id}`;
      setToken(token);
      return { token, user };
    }
    if (body?.hospitalId || body?.facilityId) {
      const facilityId = String(body.facilityId || body.hospitalId).trim().toUpperCase();
      const facilities = await request("/facilities").catch(() => request("/hospitals"));
      const facility = facilities.find((entry) => entry.id.toUpperCase() === facilityId);
      const auditor = facility && users.find((entry) => entry.role === "Auditor" && (entry.facilityId === facility.id || entry.hospitalId === facility.id));
      if (!facility || !auditor) throw new Error("Facility ID not found or no auditor is assigned to it.");
      const token = `demo-token:${auditor.id}:facility:${facility.id}`;
      setToken(token);
      return { token, user: { ...auditor, facilityId: facility.id, facilityName: facility.name, ...(facility.type === "Hospital" ? { hospitalId: facility.id, hospitalName: facility.name } : {}) } };
    }
    const user = users.find((entry) => entry.role === "Manager") || users[0];
    const token = `demo-token:${user.id}:global`;
    setToken(token);
    return { token, user: { ...user, email: body?.email || user.email } };
  }
  if (route === "/auth/me") {
    const users = await request("/users");
    const savedToken = getToken();
    const scope = getDemoScope();
    const userId = savedToken?.startsWith("demo-token:") ? savedToken.split(":")[1] : null;
    if (scope?.type === "company") {
      const manager = (await request("/companyManagers")).find((entry) => entry.id === userId);
      if (!manager) return null;
      const { managerId: _legacyManagerId, ...managerRecord } = manager;
      return { ...managerRecord, accountId: manager.companyId || manager.accountId || manager.id, role: "Manager", accountType: "Company Manager", companyId: manager.companyId };
    }
    return users.find((entry) => entry.id === userId) || users.find((entry) => entry.role === "Manager") || users[0];
  }

  const telemetryMatch = route.match(/^\/vehicles\/([^/]+)\/telemetry$/);
  if (telemetryMatch && verb === "GET") {
    const scope = getDemoScope();
    if (scope) {
      const vehicles = await request("/vehicles");
      const vehicle = vehicles.find((entry) => entry.id === telemetryMatch[1]);
      if (!matchesScope(vehicle || {}, scope)) throw new Error("This vehicle is outside your assigned company or facility.");
    }
    const readings = await request(`/temperatureReadings?vehicleId=${encodeURIComponent(telemetryMatch[1])}&_sort=timestamp&_order=asc`);
    const limit = Math.min(Number(params.get("limit") || 40), 40);
    return readings.slice(-limit).map((reading) => ({
      ts: reading.timestamp,
      temp: reading.temperature,
      humidity: reading.humidity,
      vibration: reading.vibration,
    }));
  }

  if (route === "/vehicles") {
    const vehicles = await request("/vehicles");
    const scope = getDemoScope();
    return scope ? vehicles.filter((vehicle) => matchesScope(vehicle, scope)) : vehicles;
  }

  if (route === "/dashboard/summary") {
    let [vehicles, shipments, alerts] = await Promise.all([
      request("/vehicles"), request("/shipments"), request("/alerts"),
    ]);
    const scope = getDemoScope();
    if (scope) {
      vehicles = vehicles.filter((vehicle) => matchesScope(vehicle, scope));
      shipments = shipments.filter((shipment) => matchesScope(shipment, scope));
      alerts = alerts.filter((alert) => matchesScope(alert, scope));
    }
    const openAlerts = alerts.filter((alert) => !alert.resolved);
    const count = (status) => shipments.filter((shipment) => shipment.displayStatus === status).length;
    return {
      activeShipments: shipments.filter((shipment) => shipment.status === "In Transit").length,
      deliveredCount: shipments.filter((shipment) => shipment.status === "Delivered").length,
      vehiclesOnRoad: vehicles.filter((vehicle) => vehicle.status === "In Transit").length,
      totalVehicles: vehicles.length,
      delayed: count("Delayed"),
      openAlerts: openAlerts.length,
      criticalAlerts: openAlerts.filter((alert) => alert.level === "Critical").length,
      onTimePercent: 96,
      statusBreakdown: {
        "On track": count("In Transit"),
        Delayed: count("Delayed"),
        "Temp excursion": count("Critical"),
        Delivered: count("Delivered"),
      },
    };
  }

  if (route === "/shipments" && verb === "GET") {
    let shipments = await request("/shipments");
    const scope = getDemoScope();
    if (scope) shipments = shipments.filter((shipment) => matchesScope(shipment, scope));
    const status = params.get("status");
    if (status && status !== "All") shipments = shipments.filter((shipment) => shipment.displayStatus === status || shipment.status === status);
    const query = params.get("q")?.toLowerCase();
    if (query) shipments = shipments.filter((shipment) => `${shipment.id} ${shipment.cargo} ${shipment.origin} ${shipment.destination}`.toLowerCase().includes(query));
    const facilities = await request("/facilities");
    const users = await request("/users");
    return shipments.map((shipment) => {
      const facilityId = shipment.facilityId || shipment.destinationFacilityId;
      const facility = facilities.find((entry) => entry.id === facilityId);
      const auditor = facility && users.find((entry) => entry.id === facility.auditorId);
      return {
        ...shipment,
        auditorId: shipment.auditorId || facility?.auditorId || "",
        auditorName: shipment.auditorName || auditor?.name || facility?.auditorName || "Unassigned",
      };
    });
  }

  if (route === "/shipments/create" && verb === "POST") {
    const id = `SHP-${Date.now()}`;
    const vehicle = await request(`/vehicles/${encodeURIComponent(body.vehicleId)}`);
    if (vehicle.status !== "Idle") throw new Error("Please select an available vehicle.");
    const scope = getDemoScope();
    const facilities = await request("/facilities");
    const sources = await request("/sources");
    const source = sources.find((entry) => entry.id === body.sourceId && entry.cargoCategory === body.cargo)
      || sources.find((entry) => entry.location === body.origin && entry.cargoCategory === body.cargo);
    if (!source) throw new Error("No cargo source is configured for this cargo type and city yet.");
    if (scope?.type === "company" && source.companyId !== scope.id) throw new Error("This source is outside your company.");
    if (scope?.type === "company" && vehicle.companyId !== scope.id) throw new Error("Select a vehicle assigned to your company.");
    const facility = facilities.find((entry) => entry.id === body.destinationFacilityId && entry.cargoType === body.cargo)
      || facilities.find((entry) => entry.location === body.destination && entry.cargoType === body.cargo);
    if (!facility) throw new Error("No receiving facility is configured for this cargo type and city yet.");
    const destination = `${facility.name}, ${facility.location}`;
    const expectedDeliveryDate = new Date();
    expectedDeliveryDate.setDate(expectedDeliveryDate.getDate() + 1);
    const initialTemp = Number(vehicle.temp ?? vehicle.temperature ?? body.minTemp ?? 4);
    const initialHumidity = Number(vehicle.humidity ?? 46);
    const nowTimeStr = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const shipment = await request("/shipments", {
      method: "POST",
      body: {
        ...body,
        id,
        category: body.cargo,
        originCity: source.location,
        sourceName: source.name,
        sourceLocation: `${source.name}, ${source.location}`,
        companyId: source.companyId,
        companyName: source.companyName,
        companyManagerId: source.companyManagerId || source.managerId,
        companyManagerName: source.managerName,
        destinationCity: facility.location,
        destinationFacilityId: facility.id,
        destination,
        route: `${source.companyName} · ${source.name}, ${source.location} → ${destination}`,
        facilityId: facility.id,
        facilityName: facility.name,
        destinationOrganizationId: facility.organizationId || facility.id,
        destinationOrganizationName: facility.organizationName || facility.name,
        destinationOrganizationType: facility.organizationType || facility.type || facility.facilityType,
        facilityType: facility.facilityType || facility.type,
        auditorId: facility.auditorId,
        auditorName: facility.auditorName || "Unassigned",
        hospitalId: facility.type === "Hospital" ? facility.id : "",
        hospitalName: facility.type === "Hospital" ? facility.name : "",
        workerId: vehicle.driverId,
        workerName: vehicle.driver,
        minTemp: Number(body.minTemp),
        maxTemp: Number(body.maxTemp),
        currentTemp: initialTemp,
        currentHumidity: initialHumidity,
        createdAt: new Date().toISOString(),
        expectedDeliveryDate: expectedDeliveryDate.toISOString().slice(0, 10),
        status: "In Transit",
        displayStatus: "In Transit",
        receiverDisposition: "PENDING",
        tripStatus: "IN_TRANSIT",
        isDocked: false,
        gateArrived: false,
        progress: 0,
        timeSeriesData: [
          {
            time: nowTimeStr,
            temp: initialTemp,
            humidity: initialHumidity,
          },
        ],
      },
    });
    await request(`/vehicles/${encodeURIComponent(vehicle.id)}`, {
      method: "PATCH",
      body: {
        status: "In Transit", shipmentId: id, origin: source.location,
        originCity: source.location, sourceName: source.name,
        companyId: source.companyId, companyName: source.companyName,
        companyManagerId: source.companyManagerId || source.managerId, companyManagerName: source.managerName,
        destination: facility.location, destinationCity: facility.location,
        destinationFacilityId: facility.id, facilityId: facility.id,
        facilityName: facility.name, route: `${body.origin || source.location} → ${facility.location}`,
        hospitalId: facility.type === "Hospital" ? facility.id : "",
        progress: 0,
      },
    });
    broadcastDataSync("shipments", { id });
    return shipment;
  }

  if (route === "/options") {
    const [cargoTypes, locations, facilities, sources, companies] = await Promise.all([
      request("/cargoTypes"),
      request("/locations"),
      request("/facilities"),
      request("/sources"),
      request("/companies"),
    ]);
    const scope = getDemoScope();
    const visibleSources = scope?.type === "company" ? sources.filter((source) => source.companyId === scope.id) : sources;
    const visibleCargoTypes = scope?.type === "company"
      ? cargoTypes.filter((cargoType) => visibleSources.some((source) => source.cargoCategory === cargoType.name))
      : cargoTypes;
    return { cargoTypes: visibleCargoTypes, locations: locations.map((location) => location.name), facilities, sources: visibleSources, companies };
  }

  if (route === "/ai/overview") return [];

  if (route === "/alerts" && verb === "GET") {
    let alerts = await request("/alerts");
    const scope = getDemoScope();
    if (scope) alerts = alerts.filter((alert) => matchesScope(alert, scope));
    const status = params.get("status");
    const level = params.get("level");
    if (status === "open") alerts = alerts.filter((alert) => !alert.resolved);
    if (status === "resolved") alerts = alerts.filter((alert) => alert.resolved);
    if (level && level !== "All") alerts = alerts.filter((alert) => alert.level === level);
    const limit = Number(params.get("limit") || alerts.length);
    return alerts.slice(0, limit);
  }

  const alertReviewMatch = route.match(/^\/alerts\/([^/]+)\/review$/);
  if (alertReviewMatch && verb === "PATCH") {
    const alert = await request(`/alerts/${encodeURIComponent(alertReviewMatch[1])}`);
    const scope = getDemoScope();
    if (scope && !matchesScope(alert, scope)) throw new Error("This alert is outside your company or facility.");
    if (alert.source !== "worker_report") throw new Error("Only worker problem reports can be reviewed here.");
    if (!["Accepted", "Rejected"].includes(body?.reviewStatus)) throw new Error("Choose Accept or Reject for this report.");
    return request(`/alerts/${encodeURIComponent(alert.id)}`, {
      method: "PATCH",
      body: {
        reviewStatus: body.reviewStatus,
        reviewedAt: new Date().toISOString(),
        reviewedBy: scope?.userId || "",
      },
    });
  }

  const resolveMatch = route.match(/^\/alerts\/([^/]+)\/resolve$/);
  if (resolveMatch && verb === "PATCH") {
    const alert = await request(`/alerts/${encodeURIComponent(resolveMatch[1])}`);
    const scope = getDemoScope();
    if (scope && !matchesScope(alert, scope)) throw new Error("This alert is outside your company or facility.");
    await request(`/alerts/${encodeURIComponent(resolveMatch[1])}`, { method: "PATCH", body: { resolved: true, status: "resolved" } });
    return { success: true };
  }

  if (route.startsWith("/reports/compliance/")) return { success: true };

  if (route === "/inventory" && verb === "GET") {
    const [items, units] = await Promise.all([request("/inventoryItems"), request("/storageUnits")]);
    const scope = getDemoScope();
    const visibleItems = scope?.type === "company" ? items.filter((item) => item.companyId === scope.id) : items;
    const unitIds = new Set(visibleItems.map((item) => item.unitId).filter(Boolean));
    return {
      units: scope?.type === "company" ? units.filter((unit) => unitIds.has(unit.id)) : units,
      items: visibleItems.map((item) => ({
        ...item,
        unitName: units.find((unit) => unit.id === item.unitId)?.name || item.unitName || "Unknown location",
        status: Number(item.qty) < Number(item.minStock) ? "Low" : "In stock",
      })),
    };
  }

  const inventoryMatch = route.match(/^\/inventory\/([^/]+)$/);
  if (inventoryMatch && verb === "PATCH") {
    const items = await request("/inventoryItems");
    const item = items.find((entry) => entry.sku === inventoryMatch[1]);
    if (!item) throw new Error("Inventory item not found.");
    const scope = getDemoScope();
    if (scope?.type === "company" && item.companyId !== scope.id) throw new Error("This inventory item belongs to another company.");
    const qty = Number(body.qty);
    return request(`/inventoryItems/${encodeURIComponent(item.id)}`, { method: "PATCH", body: { qty, status: qty < item.minStock ? "Low" : "In stock" } });
  }

  if (route === "/inventory" && verb === "POST") {
    const items = await request("/inventoryItems");
    if (items.some((item) => item.sku === body.sku)) throw new Error("That SKU already exists.");
    const scope = getDemoScope();
    const company = scope?.type === "company" ? (await request("/companies")).find((entry) => entry.id === scope.id) : null;
    return request("/inventoryItems", {
      method: "POST",
      body: { ...body, ...(company ? { companyId: company.id, companyName: company.name } : {}), id: `inv-${Date.now()}`, category: body.category || company?.cargoCategory || "General", unitType: body.unitType || "units", currentTemp: 0 },
    });
  }

  if (route === "/settings" && verb === "GET") {
    const settings = await request("/settings");
    const scope = getDemoScope();
    return (scope?.type === "company"
      ? settings.find((entry) => entry.companyId === scope.id)
      : settings[0]) || {};
  }
  if (route === "/settings" && verb === "PUT") {
    const settings = await request("/settings");
    const scope = getDemoScope();
    if (scope?.type === "facility") throw new Error("Only company managers can update company settings.");
    const current = scope?.type === "company"
      ? settings.find((entry) => entry.companyId === scope.id)
      : settings[0];
    const company = scope?.type === "company"
      ? (await request("/companies")).find((entry) => entry.id === scope.id)
      : null;
    const saved = current
      ? await request(`/settings/${current.id}`, { method: "PATCH", body: { ...body, ...(company ? { companyId: scope.id, companyName: company.name } : {}) } })
      : await request("/settings", { method: "POST", body: { id: "1", ...body } });
    return saved;
  }

  if (route === "/myProfile" && verb === "GET") {
    const profiles = await request("/myProfile");
    const scope = getDemoScope();
    if (scope?.type === "company") {
      const profile = profiles.find((entry) => entry.userId === scope.userId);
      if (profile) {
        const { managerId: _legacyManagerId, ...profileRecord } = profile;
        const manager = (await request("/companyManagers")).find((entry) => entry.id === scope.userId);
        return { ...profileRecord, accountId: manager?.companyId || profile.accountId || manager?.accountId || scope.id };
      }
      const manager = (await request("/companyManagers")).find((entry) => entry.id === scope.userId);
      if (!manager) return null;
      const { managerId: _legacyManagerId, ...managerRecord } = manager;
      return {
        ...managerRecord,
        id: manager.id,
        userId: manager.id,
        accountId: manager.companyId || manager.accountId || manager.id,
        role: "Manager",
        team: manager.companyName || "Manager",
        avatar: manager.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase(),
      };
    }
    if (!profiles[0]) return null;
    const { managerId: _legacyManagerId, ...profileRecord } = profiles[0];
    return profileRecord;
  }

  const profileMatch = route.match(/^\/myProfile\/([^/]+)$/);
  if (profileMatch && verb === "PATCH") {
    const scope = getDemoScope();
    if (scope?.type === "facility") throw new Error("Auditor profile editing is not available in the manager portal.");
    const profiles = await request("/myProfile");
    const profile = profiles.find((entry) => entry.id === profileMatch[1] || entry.userId === profileMatch[1]);
    if (!profile && scope?.type === "company" && profileMatch[1] === scope.userId) {
      const manager = (await request("/companyManagers")).find((entry) => entry.id === scope.userId);
      if (!manager) throw new Error("Your manager account could not be found.");
      const { managerId: _legacyManagerId, ...managerRecord } = manager;
      const changes = { name: body.name, email: body.email, location: body.location, phone: body.phone };
      const savedManager = await request(`/companyManagers/${encodeURIComponent(manager.id)}`, { method: "PATCH", body: changes });
      const companies = await request("/companies");
      const company = companies.find((entry) => entry.id === manager.companyId);
      if (company) await request(`/companies/${encodeURIComponent(company.id)}`, { method: "PATCH", body: { email: changes.email } });
      const savedProfile = {
        ...managerRecord,
        ...body,
        ...changes,
        id: `profile-${manager.id}`,
        userId: manager.id,
        accountId: manager.companyId || manager.accountId || manager.id,
        role: "Manager",
        team: manager.companyName || "Manager",
      };
      await request("/myProfile", { method: "POST", body: savedProfile });
      const users = await request("/users");
      if (users.some((entry) => entry.id === manager.id)) {
        await request(`/users/${encodeURIComponent(manager.id)}`, { method: "PATCH", body: changes });
      }
      const { managerId: _savedManagerId, ...savedManagerRecord } = savedManager;
      return { ...savedProfile, ...savedManagerRecord, id: savedProfile.id, userId: manager.id, accountId: manager.companyId || manager.accountId || manager.id };
    }
    if (!profile) throw new Error("My Profile record could not be found.");
    if (scope?.type === "company" && profile.userId !== scope.userId) throw new Error("You can only update your own manager profile.");
    const saved = await request(`/myProfile/${encodeURIComponent(profile.id)}`, { method: "PATCH", body });
    if (scope?.type === "company") {
      const sharedIdentity = { name: saved.name, email: saved.email, location: saved.location, phone: saved.phone };
      await request(`/companyManagers/${encodeURIComponent(scope.userId)}`, { method: "PATCH", body: sharedIdentity });
      const companies = await request("/companies");
      const company = companies.find((entry) => entry.id === scope.id);
      if (company) await request(`/companies/${encodeURIComponent(company.id)}`, { method: "PATCH", body: { email: sharedIdentity.email } });
      const users = await request("/users");
      if (users.some((entry) => entry.id === scope.userId)) {
        await request(`/users/${encodeURIComponent(scope.userId)}`, { method: "PATCH", body: sharedIdentity });
      }
    }
    const { managerId: _legacyManagerId, ...cleanSavedProfile } = saved;
    return cleanSavedProfile;
  }

  if (route === "/assignments" && verb === "GET") {
    const assignments = await request("/assignments");
    const scope = getDemoScope();
    return scope ? assignments.filter((assignment) => matchesScope(assignment, scope)) : assignments;
  }

  if (route === "/assignments" && verb === "POST") {
    const scope = getDemoScope();
    if (scope?.type === "company" && body.companyId !== scope.id) throw new Error("Tasks can only be assigned within your company.");
    if (scope?.type === "facility") throw new Error("Receiving auditors cannot assign driver tasks.");
    if (scope?.type === "company") {
      const [worker, shipment] = await Promise.all([
        request(`/users/${encodeURIComponent(body.workerId)}`),
        body.shipmentId ? request(`/shipments/${encodeURIComponent(body.shipmentId)}`) : Promise.resolve(null),
      ]);
      if (worker.companyId !== scope.id || !isDriver(worker.role)) throw new Error("Choose a driver from your company.");
      if (shipment && shipment.companyId !== scope.id) throw new Error("This shipment is outside your company.");
    }
    return request(route, { method: verb, body });
  }

  const assignmentMatch = route.match(/^\/assignments\/([^/]+)$/);
  if (assignmentMatch && verb === "PATCH") {
    const assignment = await request(`/assignments/${encodeURIComponent(assignmentMatch[1])}`);
    const scope = getDemoScope();
    if (scope && !matchesScope(assignment, scope)) throw new Error("This task is outside your company or facility.");
    if (scope?.type === "facility") throw new Error("Receiving auditors cannot edit driver tasks.");
    if (scope?.type === "company") {
      const worker = await request(`/users/${encodeURIComponent(body.workerId || assignment.workerId)}`);
      if (worker.companyId !== scope.id || !isDriver(worker.role)) throw new Error("Choose a driver from your company.");
      if (body.shipmentId) {
        const shipment = await request(`/shipments/${encodeURIComponent(body.shipmentId)}`);
        if (shipment.companyId !== scope.id) throw new Error("This shipment is outside your company.");
      }
    }
    return request(route, { method: verb, body });
  }

  if (route === "/reports" && verb === "GET") {
    const reports = await request("/reports");
    const scope = getDemoScope();
    return scope ? reports.filter((report) => matchesScope(report, scope)) : reports;
  }

  if (route === "/reports" && verb === "POST") {
    const scope = getDemoScope();
    if (scope?.type !== "facility") throw new Error("Only the receiving facility auditor can submit an audit report.");
    const shipment = (await request("/shipments")).find((entry) => entry.id === body.shipmentId);
    if (!shipment || shipment.facilityId !== scope.id) throw new Error("This shipment is not assigned to your receiving facility.");
    const auditor = (await request("/users")).find((entry) => entry.id === scope.userId);
    const temperatureAtDelivery = Number(body.temperatureAtDelivery);
    if (!Number.isFinite(temperatureAtDelivery)) throw new Error("Enter the cargo temperature recorded at delivery.");
    const temperatureWithinRange = temperatureAtDelivery >= shipment.minTemp && temperatureAtDelivery <= shipment.maxTemp;
    const status = temperatureWithinRange && body.qualityCondition === "Good" && body.packagingCondition === "Intact"
      ? "Passed"
      : "Needs review";
    return request(route, { method: verb, body: {
      ...body,
      id: body.id || `RPT-${Date.now()}`,
      title: body.title || `Delivery audit · ${shipment.id}`,
      shipmentId: shipment.id,
      companyId: shipment.companyId,
      companyName: shipment.companyName,
      companyManagerId: shipment.companyManagerId,
      companyManagerName: shipment.companyManagerName,
      sourceName: shipment.sourceName,
      originCity: shipment.originCity,
      facilityId: shipment.facilityId,
      facilityName: shipment.facilityName,
      auditorId: scope.userId,
      auditor: auditor?.name || "Receiving auditor",
      temperatureAtDelivery,
      temperatureUnit: "°C",
      temperatureWithinRange,
      status,
      auditedAt: new Date().toISOString(),
      date: body.date || new Date().toISOString().slice(0, 10),
    } });
  }

  if (route === "/hospitals" && verb === "GET") {
    const hospitals = await request("/hospitals");
    const scope = getDemoScope();
    return scope?.type === "facility" ? hospitals.filter((hospital) => hospital.id === scope.id) : hospitals;
  }

  if (route === "/facilities" && verb === "GET") {
    const facilities = await request("/facilities");
    const scope = getDemoScope();
    return scope?.type === "facility" ? facilities.filter((facility) => facility.id === scope.id) : facilities;
  }

  if (route === "/destination-auditors" && verb === "GET") {
    const [shipments, facilities, users] = await Promise.all([
      request("/shipments"), request("/facilities"), request("/users"),
    ]);
    const scope = getDemoScope();
    const visibleShipments = scope ? shipments.filter((shipment) => matchesScope(shipment, scope)) : shipments;
    const facilityIds = new Set(visibleShipments.map((shipment) => shipment.facilityId || shipment.destinationFacilityId).filter(Boolean));
    return facilities.filter((facility) => facilityIds.has(facility.id)).map((facility) => {
      const auditor = users.find((entry) => entry.id === facility.auditorId)
        || users.find((entry) => entry.role === "Auditor" && (entry.facilityId || entry.hospitalId) === facility.id);
      return {
        id: facility.id,
        auditorId: auditor?.id || "",
        accountId: auditor?.accountId || auditor?.id || "",
        name: auditor?.name || facility.auditorName || "Auditor not assigned",
        email: auditor?.email || "",
        role: "Auditor",
        facilityId: facility.id,
        facilityName: facility.name,
        facilityType: facility.facilityType || facility.type,
        location: facility.location,
      };
    });
  }

  if (route === "/companies" && verb === "GET") {
    const companies = await request(route);
    const scope = getDemoScope();
    return scope?.type === "company" ? companies.filter((company) => company.id === scope.id) : companies;
  }

  if (route === "/companyManagers" && verb === "GET") {
    const managers = await request(route);
    const scope = getDemoScope();
    return scope?.type === "company" ? managers.filter((manager) => manager.companyId === scope.id) : managers;
  }

  if (route === "/portal-options" && verb === "GET") {
    return { companyManagers: await request("/companyManagers") };
  }

  if (route === "/sources" && verb === "GET") {
    const sources = await request(route);
    const scope = getDemoScope();
    return scope?.type === "company" ? sources.filter((source) => source.companyId === scope.id) : sources;
  }

  if (route === "/users" && verb === "GET") {
    const users = await request(route);
    const scope = getDemoScope();
    if (scope?.type === "company") return users.filter((user) => isDriver(user.role) && user.companyId === scope.id);
    if (scope?.type === "facility") return users.filter((user) => user.role === "Auditor" && (user.facilityId || user.hospitalId) === scope.id);
    return users;
  }

  if (route === "/users" && verb === "POST") {
    const scope = getDemoScope();
    if (scope?.type === "company") {
      if (!isDriver(body.role)) throw new Error("Company managers can add driver accounts only.");
      const [company, manager] = await Promise.all([
        request("/companies").then((rows) => rows.find((entry) => entry.id === scope.id)),
        request("/companyManagers").then((rows) => rows.find((entry) => entry.id === scope.userId)),
      ]);
      const created = await request(route, { method: verb, body: {
        ...body,
        companyId: scope.id,
        companyName: company?.name || "",
        companyManagerId: scope.userId,
        companyManagerName: manager?.name || "",
        sourceName: company?.sourceName || "",
        location: body.location || company?.sourceLocation || "",
      } });
      broadcastDataSync("users", { id: created?.id });
      return created;
    }
    if (scope?.type === "facility") throw new Error("Auditors cannot create driver accounts.");
    const created = await request(route, { method: verb, body });
    broadcastDataSync("users", { id: created?.id });
    return created;
  }

  const userMatch = route.match(/^\/users\/([^/]+)$/);
  if (userMatch && (verb === "PATCH" || verb === "DELETE")) {
    const current = await request(`/users/${encodeURIComponent(userMatch[1])}`);
    const scope = getDemoScope();
    if (scope?.type === "company" && (!isDriver(current.role) || current.companyId !== scope.id)) throw new Error("This driver is outside your company.");
    if (scope?.type === "company" && body?.role && !isDriver(body.role)) throw new Error("Company managers can manage drivers only.");
    if (scope?.type === "facility") throw new Error("Auditors cannot edit users here.");
    if (verb === "DELETE") return request(route, { method: verb });
    const company = scope?.type === "company" ? (await request("/companies")).find((entry) => entry.id === scope.id) : null;
    return request(route, { method: verb, body: { ...body, ...(scope?.type === "company" ? { companyId: scope.id, companyName: company?.name || "" } : {}) } });
  }

  if (route === "/messages" && verb === "GET") {
    const messages = await request(route);
    const scope = getDemoScope();
    return scope?.type === "company" ? messages.filter((message) => message.companyId === scope.id) : messages;
  }

  if (route === "/messages" && verb === "POST") {
    const scope = getDemoScope();
    if (scope?.type === "company" && body.companyId !== scope.id) throw new Error("You can only message drivers in your company.");
    if (scope?.type === "company") {
      const recipient = await request(`/users/${encodeURIComponent(body.toUserId || body.workerId)}`);
      if (recipient.companyId !== scope.id || !isDriver(recipient.role)) throw new Error("You can only message drivers in your company.");
    }
    const created = await request(route, { method: verb, body });
    broadcastDataSync("messages", { id: created?.id });
    return created;
  }

  if (route === "/alerts" && verb === "POST") {
    const scope = getDemoScope();
    if (scope?.type === "facility") throw new Error("Receiving auditors cannot create operational alerts here.");
    if (scope?.type === "company" && body.companyId !== scope.id) throw new Error("You can only create alerts for your company.");
    return request(route, { method: verb, body });
  }

  if (route === "/users") return request(route);
  return request(`${route}${url.search}`, { method: verb, ...(body === undefined ? {} : { body }) });
}

export async function downloadFile(_path, filename = "cryoguard-report.pdf", report = {}) {
  const safeReport = report && typeof report === "object" ? report : {};
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const generatedAt = new Date().toLocaleString("en-IN");

  // Header Banner
  pdf.setFillColor(3, 8, 20);
  pdf.rect(0, 0, pageWidth, 34, "F");
  pdf.setFillColor(56, 189, 248);
  pdf.rect(0, 0, pageWidth, 2.5, "F");

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(16);
  pdf.setTextColor(241, 245, 249);
  pdf.text("CryoGuard AI", 14, 14);

  pdf.setFontSize(9.5);
  pdf.setTextColor(56, 189, 248);
  pdf.text("SHIPMENT & COLD-CHAIN COMPLIANCE REPORT", 14, 21);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(148, 163, 184);
  pdf.text(`Reference: ${safeReport.id || safeReport.shipmentId || "N/A"}  |  Generated: ${generatedAt}`, 14, 28);

  const details = [
    ["Report Title", safeReport.title || "Shipment compliance report"],
    ["Shipment ID", safeReport.shipmentId || safeReport.id || "—"],
    ["Cargo", safeReport.cargo || safeReport.category || "—"],
    ["Source Company", `${safeReport.companyName || "—"}${safeReport.companyId ? ` (${safeReport.companyId})` : ""}`],
    ["Dispatch Source", `${safeReport.sourceName || safeReport.sourceLocation || safeReport.origin || "—"}${safeReport.originCity ? ` · ${safeReport.originCity}` : ""}`],
    ["Destination Facility", `${safeReport.facilityName || safeReport.hospitalName || safeReport.destination || "—"}${safeReport.facilityId || safeReport.hospitalId ? ` (${safeReport.facilityId || safeReport.hospitalId})` : ""}`],
    ["Assigned Driver", safeReport.workerName || safeReport.driver || "—"],
    ["Vehicle ID", safeReport.vehicleId || "—"],
    ["Receiving Auditor", safeReport.auditorName || safeReport.auditor || "—"],
    ["Safe Temp Range", safeReport.minTemp != null || safeReport.maxTemp != null ? `${safeReport.minTemp ?? "—"}°C to ${safeReport.maxTemp ?? "—"}°C` : "—"],
    [
      "Recorded Temperature",
      safeReport.temperatureAtDelivery != null
        ? `${safeReport.temperatureAtDelivery}${safeReport.temperatureUnit || "°C"}`
        : safeReport.currentTemp != null || safeReport.temp != null
        ? `${safeReport.currentTemp ?? safeReport.temp}°C`
        : "—",
    ],
    ["Within Safe Range", safeReport.temperatureWithinRange === undefined ? "Pending verification" : safeReport.temperatureWithinRange ? "Yes" : "No"],
    ["Cargo Condition", safeReport.qualityCondition || "Pending"],
    ["Packaging Condition", safeReport.packagingCondition || "Pending"],
    ["Shipment Status", safeReport.displayStatus || safeReport.status || "Pending"],
    ["Receiving Disposition", safeReport.receiverDisposition || "PENDING"],
    ["Audit Notes", safeReport.auditNotes || safeReport.notes || "—"],
  ];

  renderTable(pdf, {
    startY: 42,
    head: [["Attribute", "Recorded Value"]],
    body: details,
    theme: "grid",
    styles: {
      fontSize: 9,
      cellPadding: 2.8,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [56, 189, 248],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 52, fillColor: [241, 245, 249] },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 14, right: 14 },
  });

  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text("CryoGuard AI — Cold-Chain Monitoring & Quality Assurance Platform", 14, pageHeight - 10);

  const safeName = String(filename || "cryoguard-report").replace(/\.(pdf|txt)$/i, "") + ".pdf";
  pdf.save(safeName);
  return true;
}

export async function downloadDashboardSummaryPdf({
  summary = {},
  vehicles = [],
  shipments = [],
  alerts = [],
  user = null,
} = {}) {
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const generatedAt = new Date().toLocaleString("en-IN");

  // Header Banner
  pdf.setFillColor(3, 8, 20);
  pdf.rect(0, 0, pageWidth, 36, "F");
  pdf.setFillColor(56, 189, 248);
  pdf.rect(0, 0, pageWidth, 2.5, "F");

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(16);
  pdf.setTextColor(241, 245, 249);
  pdf.text("CryoGuard AI — Fleet Operations Report", 14, 14);

  pdf.setFontSize(9.5);
  pdf.setTextColor(56, 189, 248);
  pdf.text(
    `${user?.companyName || "Fleet Operations"}${user?.companyId ? ` (${user.companyId})` : ""}`,
    14,
    21.5
  );

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(148, 163, 184);
  pdf.text(
    `Manager: ${user?.name || "Fleet Manager"}  |  Generated: ${generatedAt}`,
    14,
    29
  );

  // Section 1: KPI Summary
  let y = 44;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text("1. Operational KPI Summary", 14, y);
  y += 3;

  const kpiRows = [
    ["Active Shipments", String(summary?.activeShipments ?? 0), "Delivered Shipments", String(summary?.deliveredCount ?? 0)],
    ["Vehicles On Road", `${summary?.vehiclesOnRoad ?? 0} / ${summary?.totalVehicles ?? vehicles.length}`, "Delayed Shipments", String(summary?.delayed ?? 0)],
    ["Open Alerts", String(summary?.openAlerts ?? 0), "Critical Alerts", String(summary?.criticalAlerts ?? 0)],
    ["On-Time Delivery", `${summary?.onTimePercent ?? 96}%`, "Total Tracked Shipments", String(shipments.length)],
  ];

  renderTable(pdf, {
    startY: y,
    head: [["Metric", "Value", "Metric", "Value"]],
    body: kpiRows,
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [15, 23, 42] },
    headStyles: { fillColor: [15, 23, 42], textColor: [56, 189, 248], fontStyle: "bold" },
    columnStyles: {
      0: { fontStyle: "bold", fillColor: [241, 245, 249] },
      2: { fontStyle: "bold", fillColor: [241, 245, 249] },
    },
    margin: { left: 14, right: 14 },
  });

  // Section 2: Shipments Overview
  y = (pdf.lastAutoTable?.finalY || 80) + 8;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text("2. Fleet Shipments Overview", 14, y);
  y += 3;

  const shipmentRows =
    shipments.length > 0
      ? shipments.slice(0, 20).map((s) => [
          s.id || "—",
          s.cargo || "—",
          `${s.originCity || s.origin || "—"} -> ${s.destinationCity || s.destination || "—"}`,
          s.vehicleId || "—",
          s.currentTemp != null ? `${s.currentTemp}°C` : "—",
          s.displayStatus || s.status || "—",
          s.receiverDisposition || "PENDING",
        ])
      : [["—", "No shipment records available", "—", "—", "—", "—", "—"]];

  renderTable(pdf, {
    startY: y,
    head: [["Shipment", "Cargo", "Route", "Vehicle", "Temp", "Lifecycle", "Disposition"]],
    body: shipmentRows,
    theme: "grid",
    styles: { fontSize: 7.8, cellPadding: 2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [15, 23, 42], textColor: [56, 189, 248], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  // Section 3: Open Alerts
  y = (pdf.lastAutoTable?.finalY || 140) + 8;
  if (y > pageHeight - 40) {
    pdf.addPage();
    y = 20;
  }
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text("3. Active Fleet Alerts", 14, y);
  y += 3;

  const openAlertsList = (alerts || []).filter((a) => !a.resolved);
  const alertRows =
    openAlertsList.length > 0
      ? openAlertsList.slice(0, 15).map((a) => [
          a.vehicleId || "—",
          a.shipmentId || "—",
          a.type || "Alert",
          a.level || "Warning",
          a.message || "—",
        ])
      : [["—", "—", "All Clear", "Normal", "No active unresolved alerts at this time."]];

  renderTable(pdf, {
    startY: y,
    head: [["Vehicle", "Shipment", "Type", "Severity", "Details"]],
    body: alertRows,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [15, 23, 42], textColor: [56, 189, 248], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  const totalPages = pdf.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text("CryoGuard AI — Fleet Operations Summary", 14, pageHeight - 8);
    pdf.text(`Page ${p} of ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: "right" });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  pdf.save(`CryoGuard_Dashboard_Report_${stamp}.pdf`);
  return true;
}
