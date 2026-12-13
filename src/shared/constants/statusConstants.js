import { getCityCoordinates } from "../utils/cityCoordinates.js";

export const SHIPMENT_STATUS = Object.freeze({
  IN_TRANSIT: "In Transit",
  DELAYED: "Delayed",
  CRITICAL: "Critical",
  DELIVERED: "Delivered",
});

export const RECEIVER_DISPOSITION = Object.freeze({
  PENDING: "PENDING",
  ADMITTED: "ADMITTED",
  REJECTED: "REJECTED",
  QUARANTINED: "QUARANTINED",
});

export const MONITORING_FILTERS = Object.freeze({
  ALL: "ALL",
  ACTIVE: "ACTIVE",
  ADMITTED: "ADMITTED",
  REJECTED: "REJECTED",
  QUARANTINED: "QUARANTINED",
  REJECTED_QUARANTINED: "REJECTED_QUARANTINED",
});

/**
 * Normalizes receiver disposition without conflating it with driver trip status.
 */
export function normalizeReceiverDisposition(shipment, linkedReport = null) {
  const raw = String(shipment?.receiverDisposition || "").trim().toUpperCase();
  if (
    raw === RECEIVER_DISPOSITION.ADMITTED ||
    raw === RECEIVER_DISPOSITION.REJECTED ||
    raw === RECEIVER_DISPOSITION.QUARANTINED ||
    raw === RECEIVER_DISPOSITION.PENDING
  ) {
    return raw;
  }

  // Only infer legacy disposition for already-delivered historical records with an existing report
  const isDelivered =
    String(shipment?.status || "").toLowerCase() === "delivered" ||
    String(shipment?.displayStatus || "").toLowerCase() === "delivered";
  if (isDelivered && linkedReport) {
    if (/passed|compliant/i.test(linkedReport.status || "")) {
      return RECEIVER_DISPOSITION.ADMITTED;
    }
    if (/reject/i.test(linkedReport.status || "")) {
      return RECEIVER_DISPOSITION.REJECTED;
    }
    if (/quarantine|review/i.test(linkedReport.status || "")) {
      return RECEIVER_DISPOSITION.QUARANTINED;
    }
  }

  return RECEIVER_DISPOSITION.PENDING;
}

/**
 * Auditor Live Telemetry shows ONLY active/pending receiving assignments.
 */
export function isShipmentActiveForReceiving(shipment, linkedReport = null) {
  const disposition = normalizeReceiverDisposition(shipment, linkedReport);
  return disposition === RECEIVER_DISPOSITION.PENDING;
}

/**
 * Driver trip completion is strictly based on shipment delivery lifecycle status,
 * independent of the facility auditor's receiving disposition.
 */
export function isShipmentCompletedForDriver(shipment) {
  const status = String(shipment?.status || "").trim().toLowerCase();
  const displayStatus = String(shipment?.displayStatus || "").trim().toLowerCase();
  const tripStatus = String(shipment?.tripStatus || "").trim().toUpperCase();
  return (
    status === "delivered" ||
    displayStatus === "delivered" ||
    tripStatus === "COMPLETED"
  );
}

/**
 * Maps a db.json shipment + related entities into the Auditor UI consignment shape
 * without mutating or destroying existing db.json records.
 */
export function normalizeConsignmentFromDb(
  shipment,
  {
    vehiclesById = new Map(),
    usersById = new Map(),
    facilitiesById = new Map(),
    readingsByVehicle = new Map(),
    alertsByShipment = new Map(),
    reportsByShipment = new Map(),
  } = {}
) {
  const vehicle = vehiclesById.get(shipment.vehicleId) || null;
  const driver = usersById.get(shipment.workerId) || null;
  const facilityId = shipment.facilityId || shipment.destinationFacilityId || "";
  const facility = facilitiesById.get(facilityId) || null;
  const report = reportsByShipment.get(shipment.id) || null;
  const shipmentAlerts = alertsByShipment.get(shipment.id) || [];

  const originCity =
    shipment.originCity ||
    shipment.origin ||
    vehicle?.originCity ||
    vehicle?.origin ||
    "Mumbai";
  const destinationCity =
    shipment.destinationCity ||
    facility?.location ||
    vehicle?.destinationCity ||
    "Pune";

  const senderCoords = getCityCoordinates(originCity);
  const receiverCoords = getCityCoordinates(destinationCity);

  const minTemp = Number(shipment.minTemp ?? vehicle?.minTemp ?? -22);
  const maxTemp = Number(shipment.maxTemp ?? vehicle?.maxTemp ?? -18);
  const currentTemp = Number(
    shipment.currentTemp ?? vehicle?.temp ?? vehicle?.temperature ?? (minTemp + maxTemp) / 2
  );
  const currentHumidity = Number(
    shipment.currentHumidity ?? vehicle?.humidity ?? 46
  );

  const rawReadings = readingsByVehicle.get(shipment.vehicleId) || [];
  const timeSeriesData =
    Array.isArray(shipment.timeSeriesData) && shipment.timeSeriesData.length > 0
      ? shipment.timeSeriesData
      : rawReadings.length > 0
      ? rawReadings.map((reading) => {
          const ts = reading.timestamp ? new Date(reading.timestamp) : null;
          const timeLabel =
            ts && !Number.isNaN(ts.getTime())
              ? ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
              : "08:00";
          return {
            time: timeLabel,
            temp: Number(reading.temperature ?? reading.temp ?? currentTemp),
            humidity: Number(reading.humidity ?? currentHumidity),
          };
        })
      : [
          {
            time: "08:00",
            temp: currentTemp,
            humidity: currentHumidity,
          },
        ];

  const receiverDisposition = normalizeReceiverDisposition(shipment, report);
  const isCompleted = isShipmentCompletedForDriver(shipment);
  const isDocked = Boolean(shipment.isDocked || isCompleted);
  const gateArrived = Boolean(shipment.gateArrived || isDocked);

  const excursionFromSeries = timeSeriesData.filter(
    (dp) => dp.temp < minTemp || dp.temp > maxTemp
  ).length;
  const openCriticalAlerts = shipmentAlerts.filter(
    (a) => !a.resolved && String(a.level || "").toLowerCase() === "critical"
  ).length;
  const transitExcursionCount = Number(
    shipment.transitExcursionCount ?? Math.max(excursionFromSeries, openCriticalAlerts)
  );

  const progress = Number(
    shipment.progress ?? vehicle?.progress ?? (isDocked ? 100 : 35)
  );

  const lat = Number(
    shipment.gps?.lat ??
      vehicle?.lat ??
      senderCoords[0] + (receiverCoords[0] - senderCoords[0]) * (progress / 100)
  );
  const lng = Number(
    shipment.gps?.lng ??
      vehicle?.lng ??
      senderCoords[1] + (receiverCoords[1] - senderCoords[1]) * (progress / 100)
  );

  const createdDate = shipment.createdAt
    ? String(shipment.createdAt).slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  return {
    id: shipment.id,
    grnId: shipment.grnId || shipment.grn || `GRN-${shipment.id}`,
    vehicleId: shipment.vehicleId || "—",
    workerId: shipment.workerId || vehicle?.driverId || "",
    drugName: shipment.cargo || shipment.category || "Cold-Chain Cargo",
    cargo: shipment.cargo || shipment.category || "Cold-Chain Cargo",
    category: shipment.category || shipment.facilityType || "Cold-Chain Logistics",
    origin: shipment.sourceLocation || `${shipment.sourceName || originCity}, ${originCity}`,
    originCity,
    destination: shipment.destination || `${facility?.name || destinationCity}, ${destinationCity}`,
    destinationCity,
    companyId: shipment.companyId || "",
    companyName: shipment.companyName || "",
    facilityId,
    facilityName: shipment.facilityName || facility?.name || "Receiving Facility",
    auditorId: shipment.auditorId || facility?.auditorId || facilityId,
    auditor: shipment.auditorName || facility?.auditorName || "Receiving Auditor",
    date: createdDate,
    createdAt: shipment.createdAt || new Date().toISOString(),
    deliveredAt: shipment.deliveredAt || shipment.deliveryDate || "",
    expectedDeliveryDate: shipment.expectedDeliveryDate || "",
    isToday: true,
    status: shipment.status || (isDocked ? SHIPMENT_STATUS.DELIVERED : SHIPMENT_STATUS.IN_TRANSIT),
    displayStatus:
      shipment.displayStatus ||
      shipment.status ||
      (isDocked ? SHIPMENT_STATUS.DELIVERED : SHIPMENT_STATUS.IN_TRANSIT),
    isDocked,
    gateArrived,
    tripStatus: isCompleted ? "COMPLETED" : "IN_TRANSIT",
    progress,
    dockLocation: shipment.dockLocation || (isDocked ? `${destinationCity} Terminal · Bay 01` : `Allocated: ${destinationCity} Bay 01`),
    tripStartTime: shipment.createdAt
      ? new Date(shipment.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : "06:30 AM",
    dockArrivalTime: shipment.dockArrivalTime || (isDocked ? "Docked" : ""),
    averageSpeedKmh: Number(
      String(vehicle?.speed || "52").replace(/[^\d.]/g, "") || 52
    ),
    remainingDistanceKm:
      isDocked || gateArrived
        ? 0
        : Number(String(vehicle?.distanceLeft || "42").replace(/[^\d.]/g, "") || 42),
    currentSpeedKmh: isDocked || gateArrived ? 0 : Number(String(vehicle?.speed || "52").replace(/[^\d.]/g, "") || 52),
    targetTempBand: { min: minTemp, max: maxTemp, unit: "°C" },
    currentTemp,
    currentHumidity,
    eta: isDocked
      ? shipment.dockArrivalTime
        ? `Docked (${shipment.dockArrivalTime})`
        : "Docked at Receiving Bay"
      : gateArrived
      ? `At ${destinationCity} Gate — Awaiting Dock Entry`
      : shipment.eta
      ? `In Transit — ETA: ${shipment.eta}`
      : "In Transit",
    transitExcursionCount,
    carrierDriver: shipment.workerName || driver?.name || vehicle?.driver || "Assigned Driver",
    carrierPhone: driver?.phone || vehicle?.driverPhone || "+91 98765 10000",
    receiverDisposition,
    inspectionObservations: shipment.inspectionObservations || report?.inspectionObservations || "",
    shipmentHistory: shipment.shipmentHistory || report?.shipmentHistory || "",
    storageLocation: shipment.storageLocation || "",
    quarantineReason: shipment.quarantineReason || shipment.rejectionReason || "",
    capaCode: shipment.capaCode || "",
    quarantineBay: shipment.quarantineBay || "",
    notes: shipment.auditNotes || report?.auditNotes || "",
    auditedAt: shipment.auditedAt || report?.auditedAt || "",
    gps: { lat, lng },
    senderGps: { lat: senderCoords[0], lng: senderCoords[1] },
    receiverGps: { lat: receiverCoords[0], lng: receiverCoords[1] },
    routeHistory: [
      { lat: senderCoords[0], lng: senderCoords[1] },
      { lat, lng },
      { lat: receiverCoords[0], lng: receiverCoords[1] },
    ],
    timeSeriesData,
  };
}
