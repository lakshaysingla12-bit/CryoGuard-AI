import { useMemo, useState } from "react";
import { useWorker } from "@worker/context/WorkerContext.jsx";
import { useDebounce } from "@shared/hooks/useDebounce.js";
import { usePagination } from "@shared/hooks/usePagination.js";
import Pagination from "@shared/components/ui/Pagination/Pagination.jsx";
import { isShipmentCompletedForDriver } from "@shared/constants/statusConstants.js";
import { getInitials } from "@shared/utils/format.js";

function formatDate(value) {
  if (!value) return "Date unavailable";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function ShipmentHistory() {
  const { worker, completedShipments, loading, error } = useWorker();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 180);
  const [dispositionFilter, setDispositionFilter] = useState("ALL");
  const [selectedId, setSelectedId] = useState(null);

  // Strictly only genuinely delivered/completed trips belonging to this authenticated driver
  const driverCompletedTrips = useMemo(() => {
    return (completedShipments || [])
      .filter((s) => s.workerId === worker?.id && isShipmentCompletedForDriver(s))
      .sort(
        (a, b) =>
          new Date(b.deliveredAt || b.deliveryDate || b.createdAt || 0) -
          new Date(a.deliveredAt || a.deliveryDate || a.createdAt || 0)
      );
  }, [completedShipments, worker?.id]);

  const filteredTrips = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    return driverCompletedTrips.filter((s) => {
      const disposition = String(s.receiverDisposition || "PENDING").toUpperCase();
      const matchesDisp =
        dispositionFilter === "ALL" || disposition === dispositionFilter;
      const matchesQuery =
        !query ||
        [
          s.id,
          s.cargo,
          s.originCity || s.origin,
          s.destinationCity || s.destination || s.facilityName,
          s.vehicleId,
        ].some((val) => String(val || "").toLowerCase().includes(query));
      return matchesDisp && matchesQuery;
    });
  }, [driverCompletedTrips, debouncedSearch, dispositionFilter]);

  const {
    pageItems: pagedTrips,
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    setPage,
  } = usePagination(filteredTrips, { pageSize: 15, resetKey: `${dispositionFilter}:${debouncedSearch}` });

  const selectedShipment =
    filteredTrips.find((s) => s.id === selectedId) || filteredTrips[0] || null;

  return (
    <div className="delivery-page">
      <header className="delivery-header">
        <div>
          <p className="delivery-eyebrow">CRYOGUARD / DRIVER PORTAL</p>
          <h1>Shipment History</h1>
          <p className="delivery-subtitle">
            Completed deliveries for {worker.name} ({worker.id})
          </p>
        </div>

        <div className="delivery-profile">
          <div className="delivery-avatar">{getInitials(worker.name, "D")}</div>
          <div>
            <strong>{worker.name}</strong>
            <span>Driver · {worker.vehicleId || "Assigned Vehicle"}</span>
          </div>
        </div>
      </header>

      {error && (
        <div className="alert alert-danger py-2 mb-3" role="alert">
          {error}
        </div>
      )}

      <section className="delivery-stats">
        <article className="delivery-stat">
          <span>Completed Trips</span>
          <strong>{driverCompletedTrips.length}</strong>
        </article>

        <article className="delivery-stat">
          <span>Admitted by Facility</span>
          <strong>
            {
              driverCompletedTrips.filter(
                (s) => String(s.receiverDisposition || "").toUpperCase() === "ADMITTED"
              ).length
            }
          </strong>
        </article>

        <article className="delivery-stat">
          <span>Pending Inspection</span>
          <strong>
            {
              driverCompletedTrips.filter(
                (s) =>
                  !s.receiverDisposition ||
                  String(s.receiverDisposition).toUpperCase() === "PENDING"
              ).length
            }
          </strong>
        </article>

        <article className="delivery-stat">
          <span>Rejected / Quarantined</span>
          <strong>
            {
              driverCompletedTrips.filter((s) =>
                ["REJECTED", "QUARANTINED"].includes(
                  String(s.receiverDisposition || "").toUpperCase()
                )
              ).length
            }
          </strong>
        </article>
      </section>

      <section className="delivery-panel">
        <div className="delivery-toolbar">
          <div>
            <h2>Completed Trip Archive</h2>
            <p>Only genuinely completed/delivered shipments assigned to your driver ID.</p>
          </div>
        </div>

        <div className="delivery-controls" style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
          <input
            type="search"
            placeholder="Search completed shipment ID, origin, destination, cargo..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ flex: 1, minWidth: "min(220px, 100%)" }}
          />
          <select
            value={dispositionFilter}
            onChange={(event) => setDispositionFilter(event.target.value)}
            aria-label="Filter by receiving disposition"
            style={{
              background: "var(--w-panel-soft)",
              color: "var(--w-text)",
              border: "1px solid var(--w-border)",
              borderRadius: "8px",
              padding: "8px 12px",
            }}
          >
            <option value="ALL">All Dispositions</option>
            <option value="PENDING">Pending Inspection</option>
            <option value="ADMITTED">Admitted</option>
            <option value="REJECTED">Rejected</option>
            <option value="QUARANTINED">Quarantined</option>
          </select>
        </div>

        {loading && driverCompletedTrips.length === 0 ? (
          <p className="delivery-empty">Loading completed shipment history…</p>
        ) : (
          <div className="delivery-layout">
            <aside className="delivery-shipment-list">
              <h3>Completed Trips ({filteredTrips.length})</h3>

              {pagedTrips.map((shipment) => (
                <button
                  type="button"
                  key={shipment.id}
                  className={`delivery-shipment-option ${
                    selectedShipment?.id === shipment.id ? "selected" : ""
                  }`}
                  onClick={() => setSelectedId(shipment.id)}
                >
                  <span className="shipment-option-id">{shipment.id}</span>
                  <strong>{shipment.cargo}</strong>
                  <span>
                    {shipment.originCity || shipment.origin} →{" "}
                    {shipment.destinationCity || shipment.facilityName || shipment.destination}
                  </span>
                  <span className="delivery-status status-delivered">
                    {shipment.displayStatus || shipment.status || "Delivered"} ·{" "}
                    {formatDate(
                      shipment.deliveredAt ||
                        shipment.deliveryDate ||
                        shipment.expectedDeliveryDate ||
                        shipment.createdAt
                    )}
                  </span>
                </button>
              ))}

              {filteredTrips.length === 0 && (
                <p className="delivery-empty">No completed trips found for your driver profile.</p>
              )}
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                startIndex={startIndex}
                endIndex={endIndex}
                onPageChange={setPage}
                itemLabel="trips"
              />
            </aside>

            {selectedShipment ? (
              <section className="delivery-detail">
                <div className="delivery-detail-heading">
                  <div>
                    <span className="shipment-option-id">{selectedShipment.id}</span>
                    <h2>{selectedShipment.cargo}</h2>
                    <p>
                      Vehicle: {selectedShipment.vehicleId} · Driver: {worker.name}
                    </p>
                  </div>

                  <span className="delivery-status status-delivered">
                    {selectedShipment.displayStatus || selectedShipment.status || "Delivered"}
                  </span>
                </div>

                <div className="delivery-destination">
                  <span>Route</span>
                  <strong>
                    {selectedShipment.sourceName || selectedShipment.originCity || selectedShipment.origin}{" "}
                    →{" "}
                    {selectedShipment.facilityName ||
                      selectedShipment.destinationCity ||
                      selectedShipment.destination}
                  </strong>
                  <span>
                    Completion Date:{" "}
                    {formatDate(
                      selectedShipment.deliveredAt ||
                        selectedShipment.deliveryDate ||
                        selectedShipment.expectedDeliveryDate ||
                        selectedShipment.createdAt
                    )}
                  </span>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                    gap: "10px",
                    marginTop: "14px",
                  }}
                >
                  <div className="delivery-destination" style={{ marginTop: 0 }}>
                    <span>Receiving Disposition</span>
                    <strong>{selectedShipment.receiverDisposition || "PENDING"}</strong>
                    <span>
                      {selectedShipment.auditorName
                        ? `Auditor: ${selectedShipment.auditorName}`
                        : "Facility receiving status"}
                    </span>
                  </div>
                  <div className="delivery-destination" style={{ marginTop: 0 }}>
                    <span>Delivery Temperature</span>
                    <strong>
                      {selectedShipment.currentTemp != null
                        ? `${selectedShipment.currentTemp}°C`
                        : "—"}
                    </strong>
                    <span>
                      Safe Band: {selectedShipment.minTemp}°C to {selectedShipment.maxTemp}°C
                    </span>
                  </div>
                </div>

                {selectedShipment.auditNotes && (
                  <p className="delivery-note" style={{ marginTop: "14px" }}>
                    <strong>Receiving Notes:</strong> {selectedShipment.auditNotes}
                  </p>
                )}
              </section>
            ) : (
              <div className="delivery-detail delivery-empty">
                Select a completed trip to inspect its delivery details.
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export default ShipmentHistory;
