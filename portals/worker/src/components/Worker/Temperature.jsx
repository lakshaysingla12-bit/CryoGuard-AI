import { useEffect, useState } from "react";
import { useWorker } from "../../context/WorkerContext";

function Temperature() {
  const { vehicle, vehicleTelemetry, worker, refreshWorkerData } = useWorker();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedRecord, setSelectedRecord] = useState(null);

  useEffect(() => {
    const vehicleId = vehicle?.id || worker?.vehicleId || "TRK-01";
    if (Array.isArray(vehicleTelemetry) && vehicleTelemetry.length > 0) {
      const min = Number(vehicle?.minTemp ?? -22);
      const max = Number(vehicle?.maxTemp ?? -18);
      const mapped = vehicleTelemetry.slice(-5).reverse().map((item, idx) => {
        const temp = Number(item.temperature ?? item.temp ?? vehicle?.temp ?? -19.6);
        const status = temp < min || temp > max ? "Warning" : "Optimal";
        return {
          id: item.id || `temp-${idx}`,
          location: `Reefer ${vehicleId} · Checkpoint ${vehicleTelemetry.length - idx}`,
          temperature: temp,
          unit: "°C",
          status,
          humidity: item.humidity ?? vehicle?.humidity ?? 48,
          lastUpdated: item.timestamp || new Date().toISOString(),
        };
      });
      setRecords(mapped);
      setError("");
    } else if (vehicle) {
      setRecords([
        {
          id: vehicle.id,
          location: `Reefer ${vehicle.id} (${vehicle.cargo || "Assigned Cargo"})`,
          temperature: Number(vehicle.temp ?? vehicle.temperature ?? -19.6),
          unit: "°C",
          status: vehicle.tempStatus === "critical" ? "Critical" : vehicle.tempStatus === "warning" ? "Warning" : "Optimal",
          humidity: vehicle.humidity ?? 48,
          lastUpdated: new Date().toISOString(),
        },
      ]);
    }
  }, [vehicle, vehicleTelemetry, worker?.vehicleId]);

  async function handleRefresh() {
    setLoading(true);
    try {
      await refreshWorkerData();
      setError("");
    } catch (err) {
      setError(err?.message || "Could not refresh temperature logs.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="dashboard-card temperature-card">
      <div className="section-header">
        <h2>Live Temperature (°C)</h2>

        <button
          type="button"
          className="temperature-edit-btn"
          onClick={handleRefresh}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {loading ? (
        <p role="status">Loading temperature data...</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button type="button" onClick={handleRefresh}>
            Try Again
          </button>
        </div>
      ) : (
        <>
          <div className="temperature-list">
            {records.map((record) => (
              <button
                type="button"
                className="temperature-row"
                key={record.id}
                onClick={() => setSelectedRecord(record)}
                aria-label={`View details for ${record.location}`}
              >
                <div className="temperature-info">
                  <h3>{record.location}</h3>

                  <strong className="normal">
                    {record.temperature} {record.unit}
                  </strong>
                </div>

                <div className="temperature-line">
                  <span>View details →</span>
                </div>
              </button>
            ))}
          </div>

          {selectedRecord && (
            <div
              className="temperature-details"
              role="dialog"
              aria-modal="true"
              aria-labelledby="temperature-detail-title"
            >
              <div className="temperature-details-header">
                <h3 id="temperature-detail-title">
                  {selectedRecord.location}
                </h3>

                <button
                  type="button"
                  className="temperature-close-icon"
                  onClick={() => setSelectedRecord(null)}
                  aria-label="Close details"
                >
                  ×
                </button>
              </div>

              <div className="temperature-detail-row">
                <span>Temperature</span>
                <strong>
                  {selectedRecord.temperature} {selectedRecord.unit}
                </strong>
              </div>

              <div className="temperature-detail-row">
                <span>Status</span>
                <strong>{selectedRecord.status}</strong>
              </div>

              <div className="temperature-detail-row">
                <span>Humidity</span>
                <strong>{selectedRecord.humidity}%</strong>
              </div>

              <div className="temperature-detail-row">
                <span>Last updated</span>
                <strong>
                  {selectedRecord.lastUpdated
                    ? new Date(
                        selectedRecord.lastUpdated
                      ).toLocaleString()
                    : "Not available"}
                </strong>
              </div>

              <button
                type="button"
                className="temperature-close-btn"
                onClick={() => setSelectedRecord(null)}
              >
                Close details
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default Temperature;
