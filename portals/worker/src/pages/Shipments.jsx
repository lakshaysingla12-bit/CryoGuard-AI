import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Download, Package, Search, Truck } from "lucide-react";
import { useWorker } from "@worker/context/WorkerContext.jsx";
import { useDebounce } from "@shared/hooks/useDebounce.js";
import { usePagination } from "@shared/hooks/usePagination.js";
import Pagination from "@shared/components/ui/Pagination/Pagination.jsx";
import Tabs from "@shared/components/ui/Tabs/Tabs.jsx";
import { isShipmentCompletedForDriver } from "@shared/constants/statusConstants.js";
import { getInitials } from "@shared/utils/format.js";

const filters = ["All", "In Transit", "Delayed", "Critical", "Delivered"];

function formatStartedAt(createdAt) {
  if (!createdAt) return "Recently assigned";
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return String(createdAt);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Shipments() {
  const { worker, shipments: rawShipments, loading, error } = useWorker();
  const [activeFilter, setActiveFilter] = useState("All");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 180);

  // Enforce strict driver-only shipment visibility
  const shipments = useMemo(
    () =>
      (rawShipments || [])
        .filter((s) => s.workerId === worker?.id)
        .map((s) => ({
          id: s.id,
          cargo: s.cargo || s.category || "Cold-Chain Cargo",
          route: `${s.originCity || s.origin || "Origin"} → ${s.facilityName || s.destinationCity || s.destination || "Destination"}`,
          vehicle: s.vehicleId || worker?.vehicleId || "—",
          minTemp: Number(s.minTemp ?? -22),
          maxTemp: Number(s.maxTemp ?? -18),
          temperature: Number(s.currentTemp ?? s.temp ?? 0),
          started: formatStartedAt(s.createdAt),
          status:
            s.displayStatus ||
            s.status ||
            (isShipmentCompletedForDriver(s) ? "Delivered" : "In Transit"),
          receiverDisposition: s.receiverDisposition || "PENDING",
        })),
    [rawShipments, worker?.id, worker?.vehicleId]
  );

  const counts = useMemo(
    () => ({
      total: shipments.length,
      transit: shipments.filter((s) => s.status === "In Transit").length,
      delayed: shipments.filter((s) => s.status === "Delayed").length,
      critical: shipments.filter((s) => s.status === "Critical").length,
      delivered: shipments.filter((s) => s.status === "Delivered").length,
    }),
    [shipments]
  );

  const visibleShipments = useMemo(() => {
    const query = debouncedSearch.toLowerCase().trim();
    return shipments.filter((shipment) => {
      const matchesFilter = activeFilter === "All" || shipment.status === activeFilter;
      const matchesSearch =
        !query ||
        [
          shipment.id,
          shipment.cargo,
          shipment.route,
          shipment.vehicle,
          shipment.status,
          shipment.receiverDisposition,
        ].some((value) => String(value).toLowerCase().includes(query));
      return matchesFilter && matchesSearch;
    });
  }, [shipments, activeFilter, debouncedSearch]);

  const {
    pageItems: pagedShipments,
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    setPage,
  } = usePagination(visibleShipments, { pageSize: 15, resetKey: `${activeFilter}:${debouncedSearch}` });

  const handleDownload = (shipment) => {
    const text = [
      "CRYOGUARD AI - DRIVER SHIPMENT SUMMARY",
      "--------------------------------------",
      `Shipment ID: ${shipment.id}`,
      `Driver: ${worker?.name || "Driver"} (${worker?.id || "—"})`,
      `Cargo: ${shipment.cargo}`,
      `Route: ${shipment.route}`,
      `Vehicle: ${shipment.vehicle}`,
      `Safe temperature range: ${shipment.minTemp}°C to ${shipment.maxTemp}°C`,
      `Current temperature: ${shipment.temperature}°C`,
      `Delivery status: ${shipment.status}`,
      `Receiving disposition: ${shipment.receiverDisposition}`,
      `Started: ${shipment.started}`,
    ].join("\n");

    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${shipment.id}-driver-summary.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="shipments-page">
      <header className="shipments-topbar">
        <div className="shipment-search top-search">
          <span style={{ display: "inline-flex", alignItems: "center" }}>
            <Search size={15} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <input
            type="search"
            placeholder="Search your assigned shipments..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search shipments"
          />
        </div>

        <div className="shipments-user">
          <div className="user-avatar">{getInitials(worker.name, "D")}</div>
          <div>
            <strong>{worker.name}</strong>
            <span>Driver Portal · {worker.id}</span>
          </div>
        </div>
      </header>

      <div className="shipments-title-row">
        <div>
          <h1>My Shipments</h1>
          <p>Shipments assigned exclusively to {worker.name} ({worker.vehicleId || "Assigned Vehicle"})</p>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger py-2 mb-3" role="alert">
          {error}
        </div>
      )}

      <section className="shipment-stats">
        <article className="shipment-stat">
          <div className="stat-icon blue"><Package size={19} strokeWidth={1.8} aria-hidden="true" /></div>
          <div>
            <strong>{counts.total}</strong>
            <span>Assigned shipments</span>
          </div>
        </article>

        <article className="shipment-stat">
          <div className="stat-icon cyan"><Truck size={19} strokeWidth={1.8} aria-hidden="true" /></div>
          <div>
            <strong>{counts.transit}</strong>
            <span>In transit</span>
          </div>
        </article>

        <article className="shipment-stat">
          <div className="stat-icon yellow"><Clock size={19} strokeWidth={1.8} aria-hidden="true" /></div>
          <div>
            <strong>{counts.delayed}</strong>
            <span>Delayed</span>
          </div>
        </article>

        <article className="shipment-stat">
          <div className="stat-icon red"><AlertTriangle size={19} strokeWidth={1.8} aria-hidden="true" /></div>
          <div>
            <strong>{counts.critical}</strong>
            <span>Critical</span>
          </div>
        </article>

        <article className="shipment-stat">
          <div className="stat-icon green"><CheckCircle2 size={19} strokeWidth={1.8} aria-hidden="true" /></div>
          <div>
            <strong>{counts.delivered}</strong>
            <span>Delivered</span>
          </div>
        </article>
      </section>

      <section className="shipment-table-card">
        <div className="shipment-table-toolbar">
          <Tabs
            items={filters}
            value={activeFilter}
            onChange={setActiveFilter}
            ariaLabel="Filter shipments by status"
            className="shipment-filters"
            buttonClassName="shipment-filter"
            activeClassName="active"
          />

          <div className="shipment-search table-search">
            <input
              type="search"
              placeholder="Filter by id, cargo, city..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Filter shipments"
            />
          </div>
        </div>

        <div className="shipment-table-scroll">
          <table className="shipment-table">
            <thead>
              <tr>
                <th>SHIPMENT</th>
                <th>CARGO</th>
                <th>ROUTE</th>
                <th>VEHICLE</th>
                <th>SAFE RANGE</th>
                <th>TEMP NOW</th>
                <th>STARTED</th>
                <th>DELIVERY STATUS</th>
                <th>RECEIVING</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {loading && shipments.length === 0 ? (
                <tr>
                  <td colSpan="10" className="shipment-empty">
                    Loading your assigned shipments...
                  </td>
                </tr>
              ) : (
                pagedShipments.map((shipment) => (
                  <tr key={shipment.id}>
                    <td className="shipment-id-cell">{shipment.id}</td>
                    <td className="shipment-cargo-cell">{shipment.cargo}</td>
                    <td className="shipment-route-cell">{shipment.route}</td>
                    <td>{shipment.vehicle}</td>
                    <td>
                      {shipment.minTemp}° to {shipment.maxTemp}°C
                    </td>
                    <td
                      className={
                        shipment.temperature < shipment.minTemp ||
                        shipment.temperature > shipment.maxTemp
                          ? "temperature-alert"
                          : ""
                      }
                    >
                      {shipment.temperature}°C
                    </td>
                    <td>{shipment.started}</td>
                    <td>
                      <span
                        className={`shipment-status status-${shipment.status
                          .toLowerCase()
                          .replaceAll(" ", "-")}`}
                      >
                        {shipment.status}
                      </span>
                    </td>
                    <td>
                      <span className="shipment-status" style={{ opacity: 0.9 }}>
                        {shipment.receiverDisposition}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="shipment-download-btn"
                        title={`Download ${shipment.id}`}
                        aria-label={`Download ${shipment.id}`}
                        onClick={() => handleDownload(shipment)}
                      >
                        <Download size={14} strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))
              )}

              {!loading && visibleShipments.length === 0 && (
                <tr>
                  <td colSpan="10" className="shipment-empty">
                    No assigned shipments match your search or selected filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="shipment-table-footer">
          Showing {pagedShipments.length} of {visibleShipments.length} matching shipments ({shipments.length} assigned)
        </div>
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalItems}
          startIndex={startIndex}
          endIndex={endIndex}
          onPageChange={setPage}
          itemLabel="shipments"
        />
      </section>
    </div>
  );
}

export default Shipments;
