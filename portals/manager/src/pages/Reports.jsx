import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { api } from "@manager/api/client.js";
import { downloadFile } from "@manager/services/reportPdfService.js";
import { useFetch } from "@shared/hooks/useFetch.js";
import { usePagination } from "@shared/hooks/usePagination.js";
import PageHeader from "@shared/components/Feedback/PageHeader.jsx";
import StatCard from "@shared/components/Feedback/StatsRow.jsx";
import StatusBadge from "@shared/components/Feedback/StatusBadge.jsx";
import Pagination from "@shared/components/ui/Pagination/Pagination.jsx";
import { ErrorMessage, Loading } from "@shared/components/Feedback/Loading.jsx";
import { useAuth } from "@manager/context/AuthContext.jsx";
import { useLive } from "@manager/context/LiveContext.jsx";

function Reports() {
  const { user } = useAuth();
  const { showToast } = useLive();
  const { data, loading, error, reload } = useFetch(api, "/reports");
  const [downloading, setDownloading] = useState("");
  const reports = data || [];
  const {
    pageItems: pagedReports,
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    setPage,
  } = usePagination(reports, { pageSize: 15 });
  const passed = reports.filter((report) => /passed|compliant/i.test(report.status || "")).length;
  const needsReview = reports.length - passed;

  useEffect(() => {
    const timer = window.setInterval(reload, 5000);
    return () => window.clearInterval(timer);
  }, [reload]);

  async function download(report) {
    setDownloading(report.id);
    try {
      await downloadFile(
        `/reports/compliance/${report.id}`,
        `${report.id}-compliance.pdf`,
        report
      );
      showToast({
        title: "Compliance PDF downloaded",
        message: `${report.id} saved successfully.`,
        kind: "success",
      });
    } catch (err) {
      showToast({
        title: "Download failed",
        message: err.message || "Could not generate compliance PDF.",
        kind: "error",
      });
    } finally {
      setDownloading("");
    }
  }

  return (
    <>
      <PageHeader
        title="Compliance Reports"
        subtitle={user?.companyId
          ? `Destination auditors' reports for ${user.companyName} shipments`
          : "Review audit results sent by destination facility auditors"}
      />

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <StatCard icon="bi-file-earmark-text" color="info" value={reports.length} label="Reports available" />
        </div>
        <div className="col-md-4">
          <StatCard icon="bi-patch-check" color="success" value={passed} label="Passed" />
        </div>
        <div className="col-md-4">
          <StatCard icon="bi-exclamation-triangle" color="warning" value={needsReview} label="Needs review" />
        </div>
      </div>

      <div className="card-box">
        <h2 className="card-title-text mb-3">Available reports</h2>
        {loading && !data ? <Loading /> : error && !data ? <ErrorMessage message={error} /> : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Report</th>
                  <th>Source company</th>
                  <th>Destination facility</th>
                  <th>Auditor</th>
                  <th>Received temp</th>
                  <th>Cargo condition</th>
                  <th>Result</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {pagedReports.map((report) => {
                  const isPassed = /passed|compliant/i.test(report.status || "");
                  return (
                    <tr key={report.id}>
                      <td>
                        <div className="fw-semibold">{report.title}</div>
                        <small className="text-secondary">{report.id}</small>
                      </td>
                      <td>
                        {report.companyName || "—"}
                        <small className="d-block text-secondary">{report.companyId || ""}</small>
                      </td>
                      <td>
                        {report.facilityName || report.hospitalName || "—"}
                        <small className="d-block text-secondary">{report.facilityId || report.hospitalId || ""} · {report.date ? new Date(`${report.date}T00:00:00`).toLocaleDateString() : report.auditedAt ? new Date(report.auditedAt).toLocaleDateString() : "Date pending"}</small>
                      </td>
                      <td>{report.auditor || "—"}</td>
                      <td>
                        {report.temperatureAtDelivery ?? "—"}{report.temperatureAtDelivery !== undefined ? report.temperatureUnit || "°C" : ""}
                        <small className="d-block text-secondary">{report.temperatureWithinRange === undefined ? "Check pending" : report.temperatureWithinRange ? "Within safe range" : "Outside safe range"}</small>
                      </td>
                      <td>
                        {report.qualityCondition || "Pending"}
                        <small className="d-block text-secondary">Packaging: {report.packagingCondition || "Pending"}</small>
                        {report.auditNotes && <small className="d-block text-secondary">Note: {report.auditNotes}</small>}
                      </td>
                      <td><StatusBadge status={isPassed ? "Compliant" : "Needs review"} /></td>
                      <td className="text-end">
                        <button
                          className="btn btn-outline-info btn-sm d-inline-flex align-items-center gap-1"
                          disabled={downloading === report.id}
                          onClick={() => download(report)}
                        >
                          <Download size={14} strokeWidth={1.8} aria-hidden="true" />
                          {downloading === report.id ? "Preparing…" : "Download PDF"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!loading && reports.length === 0 && (
              <p className="text-secondary text-center mt-3 mb-0">No reports are available yet.</p>
            )}
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              startIndex={startIndex}
              endIndex={endIndex}
              onPageChange={setPage}
              itemLabel="reports"
            />
          </div>
        )}
      </div>
    </>
  );
}

export default Reports;
