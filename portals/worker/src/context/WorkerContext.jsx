import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  broadcastDataSync,
  fetchCollection,
  patchResource,
  subscribeToDataSync,
} from "@shared/api/cryoApi.js";
import { isShipmentCompletedForDriver } from "@shared/constants/statusConstants.js";

const WorkerContext = createContext(null);

export const DEFAULT_WORKER_PROFILE = {
  id: "DR-MCPE-001-01",
  accountId: "DR-MCPE-001-01",
  name: "Priya Singh",
  email: "worker@example.com",
  phone: "+91 98765 10000",
  role: "Driver",
  companyId: "MCPE-001",
  companyName: "Mumbai Coastal Protein Exports",
  companyManagerId: "cmgr-001",
  companyManagerName: "Arvind Kapoor",
  sourceName: "Mumbai Frozen Foods Processing Plant",
  location: "Mumbai",
  vehicleId: "TRK-01",
  assignedShipmentId: "SHP-1021",
};

export function resolveWorkerSession() {
  let session = null;
  try {
    session = JSON.parse(localStorage.getItem("cryoguard_demo_session") || "null");
  } catch {
    session = null;
  }
  if (String(session?.role || "").toLowerCase() !== "worker") {
    session = {
      role: "worker",
      accountId: DEFAULT_WORKER_PROFILE.id,
      user: { ...DEFAULT_WORKER_PROFILE },
    };
    try {
      localStorage.setItem("cryoguard_demo_session", JSON.stringify(session));
      localStorage.setItem("cryoguard_token", `demo-token:${DEFAULT_WORKER_PROFILE.id}:company:${DEFAULT_WORKER_PROFILE.companyId}`);
    } catch {
      // ignore storage errors
    }
  } else if (["DR-129", "DR-001", "wrk-mcpe-001-01"].includes(session.user?.id)) {
    session = {
      ...session,
      accountId: DEFAULT_WORKER_PROFILE.id,
      user: { ...session.user, id: DEFAULT_WORKER_PROFILE.id, accountId: DEFAULT_WORKER_PROFILE.id, role: "Driver" },
    };
    try {
      localStorage.setItem("cryoguard_demo_session", JSON.stringify(session));
      localStorage.setItem("cryoguard_token", `demo-token:${DEFAULT_WORKER_PROFILE.id}:company:${session.user.companyId || DEFAULT_WORKER_PROFILE.companyId}`);
    } catch {
      // Keep this tab working even when storage is unavailable.
    }
  }
  return session;
}

export function WorkerProvider({ children }) {
  const [worker, setWorker] = useState(() => ({
    phone: "",
    ...(resolveWorkerSession()?.user || DEFAULT_WORKER_PROFILE),
  }));

  const [assignments, setAssignments] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [vehicle, setVehicle] = useState(null);
  const [vehicleTelemetry, setVehicleTelemetry] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDriverData = useCallback(async (signal) => {
    if (!worker?.id) {
      setAssignments([]);
      setShipments([]);
      setVehicle(null);
      setVehicleTelemetry([]);
      setAlerts([]);
      setLoading(false);
      return;
    }

    try {
      const [rawAssignments, rawShipments, vehiclesByDriver, rawAlerts] = await Promise.all([
        fetchCollection("assignments", { workerId: worker.id }, { signal }),
        fetchCollection("shipments", { workerId: worker.id }, { signal }),
        fetchCollection("vehicles", { driverId: worker.id }, { signal }),
        fetchCollection("alerts", { workerId: worker.id }, { signal }),
      ]);

      const driverShipments = (Array.isArray(rawShipments) ? rawShipments : []).filter(
        (s) => s.workerId === worker.id
      );

      let matchedVehicle =
        (Array.isArray(vehiclesByDriver) ? vehiclesByDriver : []).find(
          (v) => v.driverId === worker.id
        ) || null;

      if (!matchedVehicle && worker.vehicleId) {
        const fallbackList = await fetchCollection(
          "vehicles",
          { id: worker.vehicleId },
          { signal }
        );
        const candidate = Array.isArray(fallbackList) ? fallbackList[0] : null;
        if (candidate && (!candidate.driverId || candidate.driverId === worker.id)) {
          matchedVehicle = candidate;
        }
      }

      const assignedVehicleId = matchedVehicle?.id || worker.vehicleId || "";
      const readings = assignedVehicleId
        ? await fetchCollection(
            "temperatureReadings",
            { vehicleId: assignedVehicleId, _sort: "timestamp", _order: "asc" },
            { signal }
          ).catch(() => [])
        : [];

      const driverAssignments = (Array.isArray(rawAssignments) ? rawAssignments : [])
        .filter(
          (row) =>
            row.workerId === worker.id &&
            (!worker.companyId || !row.companyId || row.companyId === worker.companyId)
        )
        .map((row) => ({
          ...row,
          title: row.task || row.title || `Task for ${row.shipmentId}`,
          location: row.facilityName || row.location || row.originCity || "Assigned route",
          due: row.dueAt ? `Due ${row.dueAt}` : row.due || "No due time set",
          type: row.task || row.type || "Shipment task",
          description:
            row.description || `${row.task || "Complete the assigned task"} for ${row.shipmentId}.`,
          status: row.status || "Assigned",
        }));

      const driverAlerts = (Array.isArray(rawAlerts) ? rawAlerts : []).filter(
        (alert) => alert.workerId === worker.id
      );

      setAssignments(driverAssignments);
      setShipments(driverShipments);
      setVehicle(matchedVehicle);
      setVehicleTelemetry(Array.isArray(readings) ? readings : []);
      setAlerts(driverAlerts);
      setError("");
    } catch (err) {
      if (err.name !== "AbortError") {
        setError(err.message || "Could not load driver records from server.");
      }
    } finally {
      setLoading(false);
    }
  }, [worker?.id, worker?.companyId, worker?.vehicleId]);

  useEffect(() => {
    const controller = new AbortController();
    loadDriverData(controller.signal);

    const timer = window.setInterval(() => loadDriverData(), 5000);
    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") loadDriverData();
    };
    document.addEventListener("visibilitychange", refreshOnFocus);
    window.addEventListener("focus", refreshOnFocus);
    const unsubscribe = subscribeToDataSync(() => loadDriverData());

    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshOnFocus);
      window.removeEventListener("focus", refreshOnFocus);
      unsubscribe();
    };
  }, [loadDriverData]);

  async function updateWorker(details) {
    if (!worker?.id) throw new Error("Your driver account could not be found.");
    const saved = await patchResource("users", worker.id, details, "users");
    const updatedWorker = { ...worker, ...saved, ...details };
    setWorker(updatedWorker);
    try {
      const session = JSON.parse(localStorage.getItem("cryoguard_demo_session") || "null");
      if (String(session?.role || "").toLowerCase() === "worker") {
        localStorage.setItem(
          "cryoguard_demo_session",
          JSON.stringify({
            ...session,
            user: updatedWorker,
          })
        );
      }
    } catch {
      // The shared user record is already saved.
    }
    return updatedWorker;
  }

  async function setAssignmentStatus(id, status) {
    const updates = {
      status,
      ...(status === "Completed" ? { completedAt: new Date().toISOString() } : {}),
    };
    await patchResource("assignments", id, updates, "assignments");
    setAssignments((previous) =>
      previous.map((assignment) =>
        assignment.id === id ? { ...assignment, ...updates } : assignment
      )
    );
  }

  async function updateVehicleSetpoint(nextTemp) {
    if (!vehicle?.id) return;
    const parsed = Number(nextTemp);
    if (!Number.isFinite(parsed)) throw new Error("Invalid setpoint temperature.");
    const updated = await patchResource(
      "vehicles",
      vehicle.id,
      { targetTemperature: parsed, targetTemp: parsed },
      "vehicles"
    );
    setVehicle((prev) => (prev ? { ...prev, ...updated } : updated));
    broadcastDataSync("vehicles", { id: vehicle.id });
  }

  const startAssignment = (id) => setAssignmentStatus(id, "In Progress");
  const completeAssignment = (id) => setAssignmentStatus(id, "Completed");

  const pendingTasks = assignments.filter((task) => task.status !== "Completed").length;
  const completedTasks = assignments.filter((task) => task.status === "Completed").length;

  const activeShipments = shipments.filter((s) => !isShipmentCompletedForDriver(s));
  const completedShipments = shipments.filter((s) => isShipmentCompletedForDriver(s));
  const openAlertsCount = alerts.filter((a) => !a.resolved).length;

  return (
    <WorkerContext.Provider
      value={{
        worker,
        updateWorker,
        assignments,
        shipments,
        activeShipments,
        completedShipments,
        vehicle,
        vehicleTelemetry,
        alerts,
        loading,
        error,
        refreshWorkerData: () => loadDriverData(),
        startAssignment,
        completeAssignment,
        updateVehicleSetpoint,
        pendingTasks,
        completedTasks,
        activeShipmentsCount: activeShipments.length,
        openAlertsCount,
      }}
    >
      {children}
    </WorkerContext.Provider>
  );
}

export function useWorker() {
  const context = useContext(WorkerContext);
  if (context === null) {
    throw new Error("useWorker must be used inside WorkerProvider");
  }
  return context;
}
