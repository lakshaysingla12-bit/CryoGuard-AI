export function isAssignmentDocked(consignment) {
  const status = String(consignment?.status || "").toLowerCase();
  const eta = String(consignment?.eta || "").toLowerCase();
  const docked = Boolean(consignment?.isDocked || consignment?.tripStatus === "COMPLETED" || status === "delivered" || status.includes("docked") || eta.startsWith("docked") || eta.startsWith("completed"));
  return docked && (consignment?.receiverDisposition || "PENDING") === "PENDING";
}

export function buildDecisionSuggestion(consignment) {
  const telemetry = Array.isArray(consignment?.timeSeriesData)
    ? consignment.timeSeriesData.filter((point) => Number.isFinite(Number(point.temp)))
    : [];
  const min = Number(consignment?.targetTempBand?.min);
  const max = Number(consignment?.targetTempBand?.max);
  const hasSpec = Number.isFinite(min) && Number.isFinite(max);
  const excursionPoints = hasSpec ? telemetry.filter((point) => Number(point.temp) < min || Number(point.temp) > max) : [];
  const count = Number(consignment?.transitExcursionCount);
  const observedTemps = telemetry.map((point) => Number(point.temp));
  const observedMin = observedTemps.length ? Math.min(...observedTemps) : null;
  const observedMax = observedTemps.length ? Math.max(...observedTemps) : null;
  const fluctuation = observedTemps.length ? (observedMax - observedMin).toFixed(1) : null;
  const risk = !hasSpec || telemetry.length === 0
    ? "INSUFFICIENT DATA"
    : excursionPoints.length > 0 || (Number.isFinite(count) && count > 0)
      ? (excursionPoints.length >= 2 || count >= 2 ? "HIGH" : "ELEVATED")
      : "LOW";
  const recommendation = risk === "LOW" ? "ADMIT" : risk === "INSUFFICIENT DATA" ? "MANUAL REVIEW" : "REJECT";
  const duration = excursionPoints.length > 1
    ? `${Math.max(0, excursionPoints.length - 1)} telemetry interval(s); exact duration unavailable`
    : excursionPoints.length === 1 ? "one reading; exact duration unavailable" : "none observed in available readings";
  const cargoNotes = consignment?.inspectionObservations || consignment?.auditNotes || consignment?.notes;

  return {
    risk,
    recommendation,
    findings: [
      `Temperature compliance: ${!hasSpec ? "specification range unavailable" : telemetry.length === 0 ? "telemetry unavailable" : excursionPoints.length ? `${excursionPoints.length} of ${telemetry.length} readings outside ${min}°C to ${max}°C` : `${telemetry.length} readings within ${min}°C to ${max}°C`}.`,
      `Temperature fluctuation: ${fluctuation === null ? "cannot be assessed; readings unavailable" : `${observedMin}°C to ${observedMax}°C (${fluctuation}°C observed spread)`}.`,
      `Cold-chain integrity: ${risk === "LOW" ? "maintained in available readings" : risk === "INSUFFICIENT DATA" ? "cannot be verified from available data" : "possible excursion; review before release"}.`,
      `Excursion duration: ${duration}.`,
      `Inspection observations: ${cargoNotes || "not recorded"}.`,
      `Shipment history: ${consignment?.shipmentHistory || (telemetry.length ? `${telemetry.length} temperature checkpoints available` : "not available")}.`,
    ],
    evidence: { telemetryCount: telemetry.length, excursionCount: excursionPoints.length, reportedExcursionCount: Number.isFinite(count) ? count : null, min, max },
  };
}
