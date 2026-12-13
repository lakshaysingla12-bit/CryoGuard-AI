import {
  createPdfDocument,
  drawReportHeaderBanner,
  renderPdfTable,
} from "@shared/services/pdfReportService.js";

/**
 * Generates and downloads a single shipment compliance PDF report.
 */
export async function downloadFile(_path, filename = "cryoguard-report.pdf", report = {}) {
  const safeReport = report && typeof report === "object" ? report : {};
  const pdf = createPdfDocument("portrait");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const generatedAt = new Date().toLocaleString("en-IN");

  drawReportHeaderBanner(pdf, {
    height: 34,
    title: "CryoGuard AI",
    subtitle: "SHIPMENT & COLD-CHAIN COMPLIANCE REPORT",
    meta: `Reference: ${safeReport.id || safeReport.shipmentId || "N/A"}  |  Generated: ${generatedAt}`,
  });

  const details = [
    ["Report Title", safeReport.title || "Shipment compliance report"],
    ["Shipment ID", safeReport.shipmentId || safeReport.id || "—"],
    ["Cargo", safeReport.cargo || safeReport.category || "—"],
    ["Source Company", `${safeReport.companyName || "—"}${safeReport.companyId ? ` (${safeReport.companyId})` : ""}`],
    ["Dispatch Source", `${safeReport.sourceName || safeReport.sourceLocation || safeReport.origin || "—"}${safeReport.originCity ? ` · ${safeReport.originCity}` : ""}`],
    ["Destination Facility", `${safeReport.facilityName || safeReport.hospitalName || safeReport.destination || "—"}${safeReport.facilityId || safeReport.hospitalId ? ` (${safeReport.facilityId || safeReport.hospitalId})` : ""}`],
    ["Assigned Driver", safeReport.workerName || safeReport.driver || "—"],
    ["Vehicle ID", safeReport.vehicleId || "—"],
    ["Receiving Auditor", safeReport.auditorName || safeReport.auditor || "—"],
    ["Safe Temp Range", safeReport.minTemp != null || safeReport.maxTemp != null ? `${safeReport.minTemp ?? "—"}°C to ${safeReport.maxTemp ?? "—"}°C` : "—"],
    [
      "Recorded Temperature",
      safeReport.temperatureAtDelivery != null
        ? `${safeReport.temperatureAtDelivery}${safeReport.temperatureUnit || "°C"}`
        : safeReport.currentTemp != null || safeReport.temp != null
        ? `${safeReport.currentTemp ?? safeReport.temp}°C`
        : "—",
    ],
    ["Within Safe Range", safeReport.temperatureWithinRange === undefined ? "Pending verification" : safeReport.temperatureWithinRange ? "Yes" : "No"],
    ["Cargo Condition", safeReport.qualityCondition || "Pending"],
    ["Packaging Condition", safeReport.packagingCondition || "Pending"],
    ["Shipment Status", safeReport.displayStatus || safeReport.status || "Pending"],
    ["Receiving Disposition", safeReport.receiverDisposition || "PENDING"],
    ["Audit Notes", safeReport.auditNotes || safeReport.notes || "—"],
  ];

  renderPdfTable(pdf, {
    startY: 42,
    head: [["Attribute", "Recorded Value"]],
    body: details,
    theme: "grid",
    styles: {
      fontSize: 9,
      cellPadding: 2.8,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [56, 189, 248],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 52, fillColor: [241, 245, 249] },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 14, right: 14 },
  });

  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text("CryoGuard AI — Cold-Chain Monitoring & Quality Assurance Platform", pageWidth > 0 ? 14 : 14, pageHeight - 10);

  const safeName = String(filename || "cryoguard-report").replace(/\.(pdf|txt)$/i, "") + ".pdf";
  pdf.save(safeName);
  return true;
}

/**
 * Generates and downloads a multi-section Fleet Operations Summary PDF from the Dashboard.
 */
export async function downloadDashboardSummaryPdf({
  summary = {},
  vehicles = [],
  shipments = [],
  alerts = [],
  user = null,
} = {}) {
  const pdf = createPdfDocument("portrait");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const generatedAt = new Date().toLocaleString("en-IN");

  drawReportHeaderBanner(pdf, {
    height: 36,
    title: "CryoGuard AI — Fleet Operations Report",
    subtitle: `${user?.companyName || "Fleet Operations"}${user?.companyId ? ` (${user.companyId})` : ""}`,
    meta: `Manager: ${user?.name || "Fleet Manager"}  |  Generated: ${generatedAt}`,
  });

  let y = 44;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text("1. Operational KPI Summary", 14, y);
  y += 3;

  const kpiRows = [
    ["Active Shipments", String(summary?.activeShipments ?? 0), "Delivered Shipments", String(summary?.deliveredCount ?? 0)],
    ["Vehicles On Road", `${summary?.vehiclesOnRoad ?? 0} / ${summary?.totalVehicles ?? vehicles.length}`, "Delayed Shipments", String(summary?.delayed ?? 0)],
    ["Open Alerts", String(summary?.openAlerts ?? 0), "Critical Alerts", String(summary?.criticalAlerts ?? 0)],
    ["On-Time Delivery", `${summary?.onTimePercent ?? 96}%`, "Total Tracked Shipments", String(shipments.length)],
  ];

  renderPdfTable(pdf, {
    startY: y,
    head: [["Metric", "Value", "Metric", "Value"]],
    body: kpiRows,
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [15, 23, 42] },
    headStyles: { fillColor: [15, 23, 42], textColor: [56, 189, 248], fontStyle: "bold" },
    columnStyles: {
      0: { fontStyle: "bold", fillColor: [241, 245, 249] },
      2: { fontStyle: "bold", fillColor: [241, 245, 249] },
    },
    margin: { left: 14, right: 14 },
  });

  y = (pdf.lastAutoTable?.finalY || 80) + 8;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text("2. Fleet Shipments Overview", 14, y);
  y += 3;

  const shipmentRows =
    shipments.length > 0
      ? shipments.slice(0, 20).map((s) => [
          s.id || "—",
          s.cargo || "—",
          `${s.originCity || s.origin || "—"} -> ${s.destinationCity || s.destination || "—"}`,
          s.vehicleId || "—",
          s.currentTemp != null ? `${s.currentTemp}°C` : "—",
          s.displayStatus || s.status || "—",
          s.receiverDisposition || "PENDING",
        ])
      : [["—", "No shipment records available", "—", "—", "—", "—", "—"]];

  renderPdfTable(pdf, {
    startY: y,
    head: [["Shipment", "Cargo", "Route", "Vehicle", "Temp", "Lifecycle", "Disposition"]],
    body: shipmentRows,
    theme: "grid",
    styles: { fontSize: 7.8, cellPadding: 2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [15, 23, 42], textColor: [56, 189, 248], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  y = (pdf.lastAutoTable?.finalY || 140) + 8;
  if (y > pageHeight - 40) {
    pdf.addPage();
    y = 20;
  }
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text("3. Active Fleet Alerts", 14, y);
  y += 3;

  const openAlertsList = (alerts || []).filter((a) => !a.resolved);
  const alertRows =
    openAlertsList.length > 0
      ? openAlertsList.slice(0, 15).map((a) => [
          a.vehicleId || "—",
          a.shipmentId || "—",
          a.type || "Alert",
          a.level || "Warning",
          a.message || "—",
        ])
      : [["—", "—", "All Clear", "Normal", "No active unresolved alerts at this time."]];

  renderPdfTable(pdf, {
    startY: y,
    head: [["Vehicle", "Shipment", "Type", "Severity", "Details"]],
    body: alertRows,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.2, textColor: [15, 23, 42] },
    headStyles: { fillColor: [15, 23, 42], textColor: [56, 189, 248], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  const totalPages = pdf.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text("CryoGuard AI — Fleet Operations Summary", 14, pageHeight - 8);
    pdf.text(`Page ${p} of ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: "right" });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  pdf.save(`CryoGuard_Dashboard_Report_${stamp}.pdf`);
  return true;
}
