import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useLive } from "../context/LiveContext.jsx";
import PageHeader from "../components/PageHeader.jsx";
import AiPredictionCard from "../../../../src/components/AiPredictionCard.jsx";
import { useTheme } from "../context/ThemeContext.jsx";

function AiPredictions() {
  const { theme } = useTheme();
  const { vehicles } = useLive();
  const activeVehicles = (vehicles || []).filter((v) => v.status === "In Transit");
  const [selectedId, setSelectedId] = useState("");
  const [telemetryByVehicle, setTelemetryByVehicle] = useState({});

  const selectedVehicle =
    activeVehicles.find((v) => v.id === selectedId) || activeVehicles[0] || null;

  useEffect(() => {
    if (!selectedVehicle?.id) return;
    let cancelled = false;
    api(`/vehicles/${encodeURIComponent(selectedVehicle.id)}/telemetry`)
      .then((rows) => {
        if (!cancelled && Array.isArray(rows)) {
          setTelemetryByVehicle((prev) => ({
            ...prev,
            [selectedVehicle.id]: rows,
          }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedVehicle?.id]);

  return (
    <>
      <PageHeader
        title="AI Predictions"
        subtitle="Sliding-window thermal drift forecasting across your active fleet"
      />

      {activeVehicles.length === 0 ? (
        <div className="card-box text-secondary">
          No vehicles are currently in transit for AI thermal forecasting.
        </div>
      ) : (
        <div className="row g-3">
          <div className="col-lg-4">
            <div className="card-box h-100">
              <h5 className="card-title-text mb-3">Active Vehicles</h5>
              <div className="d-flex flex-column gap-2">
                {activeVehicles.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className={
                      "vehicle-item" + (v.id === selectedVehicle?.id ? " selected" : "")
                    }
                    onClick={() => setSelectedId(v.id)}
                  >
                    <div className="text-start">
                      <div className="fw-semibold">{v.id} · {v.shipmentId || "Cargo"}</div>
                      <small className="text-secondary">{v.cargo}</small>
                    </div>
                    <div className="text-end">
                      <div>{v.temp ?? v.temperature}°C</div>
                      <small className="text-secondary">Max {v.maxTemp}°C</small>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="col-lg-8">
            <div className="card-box">
              <h5 className="card-title-text mb-1">
                {selectedVehicle.id} · {selectedVehicle.cargo}
              </h5>
              <small className="text-secondary d-block mb-3">
                {selectedVehicle.origin} → {selectedVehicle.destination} · Driver {selectedVehicle.driver}
              </small>
              <AiPredictionCard
                theme={theme}
                telemetry={telemetryByVehicle[selectedVehicle.id] || []}
                tempMax={selectedVehicle.maxTemp}
                batchId={selectedVehicle.shipmentId || selectedVehicle.id}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default AiPredictions;
