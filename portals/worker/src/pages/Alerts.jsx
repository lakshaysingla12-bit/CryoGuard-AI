
import { useMemo, useState } from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2 } from "lucide-react";
import PageHeader from "@shared/components/Feedback/PageHeader.jsx";
import StatusBadge from "@shared/components/Feedback/StatusBadge.jsx";
import Pagination from "@shared/components/ui/Pagination/Pagination.jsx";
import Tabs from "@shared/components/ui/Tabs/Tabs.jsx";
import { usePagination } from "@shared/hooks/usePagination.js";
import { useWorker } from "@worker/context/WorkerContext.jsx";
import { useSettings } from "@worker/context/SettingsContext.jsx";
import AiPredictionCard from "@shared/components/AiPredictionCard.jsx";
import { postResource } from "@shared/api/cryoApi.js";

const levels = ["All", "Critical", "Warning"];

function WorkerAlerts() {
  const { settings } = useSettings();
  const activeTheme = settings?.darkMode === false ? "light" : "dark";
  const {
    worker,
    vehicle,
    vehicleTelemetry,
    alerts: rawAlerts,
    activeShipments,
    loading,
    refreshWorkerData,
  } = useWorker();
  const assignedVehicleId = vehicle?.id || worker?.vehicleId || "TRK-01";
  const vehicleTempMax = Number(vehicle?.maxTemp ?? -18);

  const [level, setLevel] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    type: "Temperature",
    level: "Warning",
    vehicleId: assignedVehicleId,
    shipmentId: activeShipments[0]?.id || worker?.assignedShipmentId || "",
    description: "",
  });

  const openDriverAlerts = useMemo(
    () => (rawAlerts || []).filter((alert) => alert.workerId === worker?.id && !alert.resolved),
    [rawAlerts, worker?.id]
  );

  const alerts = useMemo(
    () =>
      openDriverAlerts.filter(
        (alert) => level === "All" || alert.level === level
      ),
    [openDriverAlerts, level]
  );

  const {
    pageItems: pagedAlerts,
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    setPage,
  } = usePagination(alerts, { pageSize: 15, resetKey: level });

  const criticalCount = openDriverAlerts.filter(
    (alert) => alert.level === "Critical"
  ).length;

  async function reportIssue(e) {
    e.preventDefault();
    if (submitting) return;
    setMessage("");

    if (!form.description.trim()) {
      setMessage("Please describe the issue.");
      return;
    }

    setSubmitting(true);

    try {
      await postResource(
        "alerts",
        {
          id: `ALT-${Date.now()}`,
          source: "worker_report",
          workerId: worker?.id || "",
          workerName: worker?.name || "Driver",
          companyId: worker?.companyId || "",
          companyName: worker?.companyName || "",
          type: form.type,
          level: form.level,
          vehicleId: (form.vehicleId || assignedVehicleId).trim(),
          shipmentId: form.shipmentId.trim(),
          message: form.description.trim(),
          createdAt: new Date().toISOString(),
          resolved: false,
          status: "open",
        },
        "alerts"
      );

      setMessage("Issue reported successfully!");
      setForm({
        type: "Temperature",
        level: "Warning",
        vehicleId: assignedVehicleId,
        shipmentId: activeShipments[0]?.id || worker?.assignedShipmentId || "",
        description: "",
      });
      setShowForm(false);
      await refreshWorkerData();
      setLevel("All");
    } catch (error) {
      setMessage(error?.message || "Unable to report the issue. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }


  return (
    <div className="alerts-page worker-alerts-page">
      <PageHeader
        title="My Alerts"
        subtitle="View shipment warnings and report issues that need attention."
      />

      <div className="row g-3 mb-3">
        <div className="col-sm-6 col-xl-4">
          <div className="card-box">
            <div className="text-secondary small">Open alerts</div>
            <h3 className="mb-0">{openDriverAlerts.length}</h3>
          </div>
        </div>

        <div className="col-sm-6 col-xl-4">
          <div className="card-box">
            <div className="text-secondary small">Critical alerts</div>
            <h3 className="mb-0 text-danger">{criticalCount}</h3>
          </div>
        </div>

        <div className="col-sm-12 col-xl-4">
          <div className="card-box d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div>
              <div className="fw-semibold">Found an issue?</div>
              <small className="text-secondary">
                Report it to your manager.
              </small>
            </div>

            <button
              className="btn btn-info"
              onClick={() => {
                setShowForm(!showForm);
                setMessage("");
              }}
            >
              {showForm ? "Cancel" : "+ Report Issue"}
            </button>
          </div>
        </div>
      </div>

      {message && (
        <div
          className="alert alert-info"
          role="status"
          aria-live="polite"
        >
          {message}
        </div>
      )}

      {showForm && (
        <div className="card-box mb-3">
          <h5 className="mb-3">Report a Shipment Issue</h5>

          <form onSubmit={reportIssue}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">Issue type</label>
                <select
                  className="form-select"
                  value={form.type}
                  onChange={(e) =>
                    setForm({ ...form, type: e.target.value })
                  }
                >
                  <option value="Temperature">Temperature problem</option>
                  <option value="Door">Door issue</option>
                  <option value="Vehicle">Vehicle problem</option>
                  <option value="Shipment">Shipment issue</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label">Severity</label>
                <select
                  className="form-select"
                  value={form.level}
                  onChange={(e) =>
                    setForm({ ...form, level: e.target.value })
                  }
                >
                  <option value="Warning">Warning</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Vehicle ID (if applicable)
                </label>
                <input
                  className="form-control"
                  value={form.vehicleId}
                  onChange={(e) =>
                    setForm({ ...form, vehicleId: e.target.value })
                  }
                  placeholder="Enter vehicle ID"
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Shipment ID (if applicable)
                </label>
                <input
                  className="form-control"
                  value={form.shipmentId}
                  onChange={(e) =>
                    setForm({ ...form, shipmentId: e.target.value })
                  }
                  placeholder="Enter shipment ID"
                />
              </div>

              <div className="col-12">
                <label className="form-label">Describe the issue</label>
                <textarea
                  className="form-control"
                  rows="4"
                  required
                  maxLength={1000}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Describe what happened, where, and when..."
                />
              </div>

              <div className="col-12">
                <button
                  className="btn btn-info"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <div className="mb-3">
        <AiPredictionCard
          telemetry={vehicleTelemetry}
          tempMax={vehicleTempMax}
          batchId={worker?.assignedShipmentId || assignedVehicleId}
          theme={activeTheme}
        />
      </div>

      <div className="card-box">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
          <div>
            <h5 className="mb-1">Open Alerts</h5>
            <small className="text-secondary">
              Do not ignore critical cold-chain warnings.
            </small>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <Tabs
              items={levels}
              value={level}
              onChange={setLevel}
              ariaLabel="Filter alerts by severity"
              className="d-flex flex-wrap gap-2"
              buttonClassName="btn btn-sm"
              activeClassName="btn-info"
              inactiveClassName="btn-outline-secondary"
            />

            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={refreshWorkerData}
            >
              Refresh
            </button>
          </div>
        </div>

        {loading && (
          <p className="text-secondary text-center my-4">
            Loading alerts...
          </p>
        )}

        {!loading && alerts.length === 0 && (
          <p className="text-secondary text-center my-4 d-flex align-items-center justify-content-center gap-2">
            <CheckCircle2 size={16} strokeWidth={1.8} className="text-success" aria-hidden="true" />
            <span>No alerts found for this filter.</span>
          </p>
        )}

        {pagedAlerts.map((alert) => (
          <div className="alert-row" key={alert.id}>
            {alert.level === "Critical" ? (
              <AlertOctagon size={19} strokeWidth={1.8} className="alert-icon text-danger flex-shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle size={19} strokeWidth={1.8} className="alert-icon text-warning flex-shrink-0" aria-hidden="true" />
            )}

            <div className="flex-grow-1">
              <div className="fw-semibold">{alert.type}</div>

              <small className="text-secondary">
                {alert.vehicleId || "No vehicle ID"}{" "}
                · {alert.shipmentId || "No shipment ID"}
              </small>

              <div className="small mt-1">{alert.message}</div>
            </div>

            <StatusBadge status={alert.level} />
          </div>
        ))}

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          startIndex={startIndex}
          endIndex={endIndex}
          onPageChange={setPage}
          itemLabel="alerts"
        />
      </div>
    </div>
  );
}

export default WorkerAlerts;
