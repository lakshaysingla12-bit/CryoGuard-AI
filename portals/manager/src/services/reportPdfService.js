import {
  PDF_THEME,
  applyPdfFooters,
  createPdfDocument,
  drawReportHeaderBanner,
  drawSectionHeading,
  getPdfTableThemeDefaults,
  renderPdfTable,
} from "@shared/services/pdfReportService.js";

/**
 * Generates and downloads a single shipment compliance PDF report.
 */
export async function downloadFile(_path, filename = "cryoguard-report.pdf", report = {}) {
  const safeReport = report && typeof report === "object" ? report : {};
  const pdf = createPdfDocument("portrait");
  const generatedAt = new Date().toLocaleString("en-IN");
  const refId = safeReport.id || safeReport.shipmentId || "N/A";

  drawReportHeaderBanner(pdf, {
    height: 36,
    title: "CryoGuard AI",
    subtitle: "SHIPMENT & COLD-CHAIN COMPLIANCE REPORT",
    meta: `Reference: ${refId}  |  Generated: ${generatedAt}`,
    badgeTitle: "COMPLIANCE",
    badgeSubtitle: safeReport.displayStatus || safeReport.status || "Audit Record",
  });

  const y = drawSectionHeading(pdf, "1. Shipment & Cold-Chain Verification", 45);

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

  renderPdfTable(
    pdf,
    getPdfTableThemeDefaults({
      startY: y,
      head: [["Attribute", "Recorded Value"]],
      body: details,
      styles: { fontSize: 8.8, cellPadding: 2.8 },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 54, fillColor: PDF_THEME.bgSurface, textColor: PDF_THEME.blueDeep },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 1) {
          const val = String(data.cell.raw || "");
          if (val === "Yes" || val.includes("ADMITTED")) {
            data.cell.styles.textColor = PDF_THEME.success;
            data.cell.styles.fillColor = PDF_THEME.successBg;
            data.cell.styles.fontStyle = "bold";
          } else if (val === "No" || val.includes("QUARANTINED")) {
            data.cell.styles.textColor = PDF_THEME.danger;
            data.cell.styles.fillColor = PDF_THEME.dangerBg;
            data.cell.styles.fontStyle = "bold";
          }
        }
      },
    })
  );

  applyPdfFooters(pdf, {
    leftText: "CryoGuard AI — Cold-Chain Monitoring & Quality Assurance Platform",
    subLeftText: `Shipment Compliance Record · Ref ${refId}`,
    rightMeta: `Generated: ${generatedAt}`,
  });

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
  const generatedAt = new Date().toLocaleString("en-IN");

  drawReportHeaderBanner(pdf, {
    height: 36,
    title: "CryoGuard AI — Fleet Operations Report",
    subtitle: `${user?.companyName || "Fleet Operations"}${user?.companyId ? ` (${user.companyId})` : ""}`,
    meta: `Manager: ${user?.name || "Fleet Manager"}  |  Generated: ${generatedAt}`,
    badgeTitle: "OPERATIONS",
    badgeSubtitle: "Executive Summary",
  });

  let y = drawSectionHeading(pdf, "1. Operational KPI Summary", 45);

  const kpiRows = [
    ["Active Shipments", String(summary?.activeShipments ?? 0), "Delivered Shipments", String(summary?.deliveredCount ?? 0)],
    ["Vehicles On Road", `${summary?.vehiclesOnRoad ?? 0} / ${summary?.totalVehicles ?? vehicles.length}`, "Delayed Shipments", String(summary?.delayed ?? 0)],
    ["Open Alerts", String(summary?.openAlerts ?? 0), "Critical Alerts", String(summary?.criticalAlerts ?? 0)],
    ["On-Time Delivery", `${summary?.onTimePercent ?? 96}%`, "Total Tracked Shipments", String(shipments.length)],
  ];

  renderPdfTable(
    pdf,
    getPdfTableThemeDefaults({
      startY: y,
      head: [["Metric", "Value", "Metric", "Value"]],
      body: kpiRows,
      styles: { fontSize: 8.4, cellPadding: 2.5 },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 46, fillColor: PDF_THEME.bgSurface, textColor: PDF_THEME.blueDeep },
        1: { fontStyle: "bold", cellWidth: 45 },
        2: { fontStyle: "bold", cellWidth: 46, fillColor: PDF_THEME.bgSurface, textColor: PDF_THEME.blueDeep },
        3: { fontStyle: "bold", cellWidth: 45 },
      },
    })
  );

  y = drawSectionHeading(pdf, "2. Fleet Shipments Overview", (pdf.lastAutoTable?.finalY || 82) + 8, {
    minSpaceNeeded: 32,
  });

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

  renderPdfTable(
    pdf,
    getPdfTableThemeDefaults({
      startY: y,
      head: [["Shipment", "Cargo", "Route", "Vehicle", "Temp", "Lifecycle", "Disposition"]],
      body: shipmentRows,
      styles: { fontSize: 7.5, cellPadding: 2 },
      headStyles: { fontSize: 7.4 },
      columnStyles: {
        0: { cellWidth: 22, fontStyle: "bold" },
        1: { cellWidth: 32 },
        2: { cellWidth: 42 },
        3: { cellWidth: 18 },
        4: { cellWidth: 15 },
        5: { cellWidth: 26 },
        6: { cellWidth: 27 },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 6) {
          const val = String(data.cell.raw || "");
          if (val.includes("ADMITTED")) {
            data.cell.styles.textColor = PDF_THEME.success;
            data.cell.styles.fontStyle = "bold";
          } else if (val.includes("QUARANTINED")) {
            data.cell.styles.textColor = PDF_THEME.danger;
            data.cell.styles.fontStyle = "bold";
          }
        }
      },
    })
  );

  y = drawSectionHeading(pdf, "3. Active Fleet Alerts", (pdf.lastAutoTable?.finalY || 140) + 8, {
    minSpaceNeeded: 32,
  });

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

  renderPdfTable(
    pdf,
    getPdfTableThemeDefaults({
      startY: y,
      head: [["Vehicle", "Shipment", "Type", "Severity", "Details"]],
      body: alertRows,
      styles: { fontSize: 7.8, cellPadding: 2.2 },
      headStyles: { fontSize: 7.6 },
      columnStyles: {
        0: { cellWidth: 22, fontStyle: "bold" },
        1: { cellWidth: 24 },
        2: { cellWidth: 32 },
        3: { cellWidth: 22 },
        4: { cellWidth: 82 },
      },
      didParseCell: (data) => {
        if (data.section === "body" && data.column.index === 3) {
          const sev = String(data.cell.raw || "").toLowerCase();
          if (sev.includes("critical") || sev.includes("high")) {
            data.cell.styles.textColor = PDF_THEME.danger;
            data.cell.styles.fillColor = PDF_THEME.dangerBg;
            data.cell.styles.fontStyle = "bold";
          } else if (sev.includes("warn")) {
            data.cell.styles.textColor = PDF_THEME.warning;
            data.cell.styles.fillColor = PDF_THEME.warningBg;
            data.cell.styles.fontStyle = "bold";
          } else if (sev.includes("normal")) {
            data.cell.styles.textColor = PDF_THEME.success;
          }
        }
      },
    })
  );

  applyPdfFooters(pdf, {
    leftText: "CryoGuard AI — Fleet Operations Summary",
    subLeftText: user?.companyName ? `${user.companyName} · Cold-Chain Logistics Platform` : "Cold-Chain Logistics Platform",
    rightMeta: `Generated: ${generatedAt}`,
  });

  const stamp = new Date().toISOString().slice(0, 10);
  pdf.save(`CryoGuard_Dashboard_Report_${stamp}.pdf`);
  return true;
}
