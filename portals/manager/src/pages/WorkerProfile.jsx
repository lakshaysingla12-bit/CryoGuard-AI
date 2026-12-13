import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { api } from "@manager/api/client.js";
import PageHeader from "@shared/components/Feedback/PageHeader.jsx";
import StatsRow from "@shared/components/Feedback/StatsRow.jsx";
import StatusBadge from "@shared/components/Feedback/StatusBadge.jsx";
import WorkerTasksPanel from "@manager/components/WorkerTasksPanel.jsx";
import { useFetch } from "@shared/hooks/useFetch.js";
import { useLive } from "@manager/context/LiveContext.jsx";
import { formatDateTime, getInitials } from "@shared/utils/format.js";

function WorkerProfile() {
  const { workerId } = useParams();
  const { tick, showToast } = useLive();
  const { data: users } = useFetch(api, "/users");
  const { data: shipments, loading } = useFetch(api, "/shipments", [tick]);
  const { data: alerts, reload: reloadAlerts } = useFetch(api, "/alerts", [tick]);
  const [reviewingReportId, setReviewingReportId] = useState(null);

  async function reviewReport(report, reviewStatus) {
    setReviewingReportId(report.id);
    try {
      await api(`/alerts/${encodeURIComponent(report.id)}/review`, {
        method: "PATCH",
        body: { reviewStatus },
      });
      await reloadAlerts();
      showToast({
        title: `Report ${reviewStatus.toLowerCase()}`,
        message: `${report.type || "Driver report"} · ${report.workerName || "Driver"}`,
        kind: "success",
      });
    } catch (error) {
      showToast({ title: "Could not review report", message: error.message, kind: "error" });
    } finally {
      setReviewingReportId(null);
    }
  }

  if (!users || !shipments) {
    return <div className="card-box text-secondary">Loading driver profile…</div>;
  }

  const worker = users.find((entry) => entry.id === workerId && ["Worker", "Driver"].includes(entry.role));
  if (!worker) {
    return (
      <div className="card-box">
        <h2 className="page-title">Driver not found</h2>
        <Link to="/" className="btn btn-outline-secondary btn-sm mt-2">Back to dashboard</Link>
      </div>
    );
  }

  const workerShipments = shipments
    .filter((shipment) => shipment.workerId === worker.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const workerReports = (alerts || [])
    .filter((alert) => alert.source === "worker_report" && alert.workerId === worker.id)
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  const shipmentCounts = {
    total: workerShipments.length,
    inTransit: workerShipments.filter((shipment) => shipment.displayStatus === "In Transit").length,
    delivered: workerShipments.filter((shipment) => shipment.displayStatus === "Delivered").length,
    attention: workerShipments.filter((shipment) => ["Delayed", "Critical"].includes(shipment.displayStatus)).length,
  };

  return (
    <>
      <PageHeader title={worker.name} subtitle={`Driver profile · ${worker.location || worker.team || "Cold Chain Operations"}`}>
        <Link to="/" className="btn btn-outline-secondary btn-sm">Back to dashboard</Link>
      </PageHeader>

      <div className="card-box mb-4 d-flex flex-wrap align-items-center gap-3">
        <div className="rounded-circle bg-info-subtle text-info-emphasis d-flex align-items-center justify-content-center fw-bold" style={{ width: 52, height: 52 }}>
          {getInitials(worker.name)}
        </div>
        <div>
          <div className="fw-semibold">{worker.name}</div>
          <div className="small text-secondary">{worker.id} · {worker.email}</div>
        </div>
        <div className="ms-auto"><StatusBadge status={worker.status || "Active"} /></div>
      </div>

      <div className="row row-cols-1 row-cols-sm-2 row-cols-xl-4 g-3 mb-4">
        <div className="col"><StatsRow icon="bi-box-seam" color="primary" value={shipmentCounts.total} label="Total shipments" /></div>
        <div className="col"><StatsRow icon="bi-truck" color="info" value={shipmentCounts.inTransit} label="In transit" /></div>
        <div className="col"><StatsRow icon="bi-check-circle" color="success" value={shipmentCounts.delivered} label="Delivered" /></div>
        <div className="col"><StatsRow icon="bi-exclamation-triangle" color="warning" value={shipmentCounts.attention} label="Needs attention" /></div>
      </div>

      <WorkerTasksPanel workerId={worker.id} />

      <section className="worker-reports-panel mb-4" aria-labelledby="worker-profile-reports-title">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h5 id="worker-profile-reports-title" className="card-title-text mb-0">Issues reported by {worker.name}</h5>
          <span className="badge rounded-pill text-bg-warning">{workerReports.length}</span>
        </div>
        {workerReports.length ? (
          <div className="worker-reports-list">
            {workerReports.map((report) => (
              <article className="worker-report-row" key={report.id}>
                <div className="worker-report-mark" aria-hidden="true"><AlertTriangle size={16} strokeWidth={1.85} /></div>
                <div className="worker-report-copy flex-grow-1">
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <strong>{report.type || "Problem report"}</strong>
                    {report.shipmentId && <span className="small text-secondary">{report.shipmentId}</span>}
                  </div>
                  <p className="mb-1">{report.message}</p>
                  <small className="text-secondary">{report.createdAt ? new Date(report.createdAt).toLocaleString() : "Time unavailable"}</small>
                </div>
                <div className="d-flex flex-wrap align-items-center gap-2 ms-auto">
                  {report.reviewStatus ? (
                    <StatusBadge status={report.reviewStatus} />
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-sm btn-success"
                        disabled={reviewingReportId === report.id}
                        onClick={() => reviewReport(report, "Accepted")}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        disabled={reviewingReportId === report.id}
                        onClick={() => reviewReport(report, "Rejected")}
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : <p className="text-secondary small mb-0">This driver has not reported an issue.</p>}
      </section>

      <section className="card-box" aria-labelledby="driver-shipments-title">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div>
            <h5 id="driver-shipments-title" className="card-title-text mb-1">{worker.name}’s shipments</h5>
            <p className="text-secondary small mb-0">Shipments assigned to this driver</p>
          </div>
          <Link to={`/shipments?q=${encodeURIComponent(worker.name)}`} className="small text-decoration-none">Open shipments page</Link>
        </div>
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th>Shipment</th>
                <th>Cargo</th>
                <th>Route</th>
                <th>Vehicle</th>
                <th>Started</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {workerShipments.map((shipment) => (
                <tr key={shipment.id}>
                  <td className="fw-semibold">{shipment.id}</td>
                  <td>{shipment.cargo}</td>
                  <td>
                    <span>{shipment.companyName || shipment.sourceName || shipment.origin} → {shipment.destination}</span>
                    <small className="d-block text-secondary">Source: {shipment.sourceName || "Dispatch location"} · {shipment.originCity || shipment.origin}</small>
                    <small className="d-block text-secondary">Company ID: {shipment.companyId || "—"} · Manager: {shipment.companyManagerName || "—"}</small>
                    {shipment.facilityId && <small className="d-block text-secondary">Facility ID: {shipment.facilityId}</small>}
                    {shipment.facilityId && <small className="d-block text-secondary">Receiving auditor: {shipment.auditorName || "Unassigned"}</small>}
                  </td>
                  <td>{shipment.vehicleId}</td>
                  <td>{formatDateTime(shipment.createdAt)}</td>
                  <td><StatusBadge status={shipment.displayStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && workerShipments.length === 0 && (
            <p className="text-secondary text-center mt-3 mb-0">No shipments assigned to {worker.name}.</p>
          )}
        </div>
      </section>
    </>
  );
}

export default WorkerProfile;
