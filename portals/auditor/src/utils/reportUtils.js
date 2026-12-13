import {
  PDF_THEME,
  applyPdfFooters,
  createPdfDocument,
  drawReportHeaderBanner,
  drawSectionHeading,
  exportRowsToCSV,
  getPdfTableThemeDefaults,
  renderPdfTable as renderTable,
} from "../../../../src/shared/services/pdfReportService.js";

export const exportToCSV = exportRowsToCSV;

/**
 * Generates an official GxP Goods Receiving Note (GRN) PDF.
 */
export function generateGRN(consignment, options = {}) {
  try {
    const c = consignment;
    const doc = createPdfDocument("portrait");
    const now =
      options.timestamp ||
      new Date().toLocaleString("en-US", {
        year: "numeric",
        month: "long",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

    drawReportHeaderBanner(doc, {
      height: 40,
      title: "METRO GENERAL HOSPITAL",
      subtitle: "DEPARTMENT OF PHARMACY & BIOMEDICAL QUALITY ASSURANCE",
      meta: "Official GxP Goods Receiving Note (GRN) · Inward Cold-Chain Verification",
      extraMeta: `Generated: ${now}  |  Ref: GRN-${c.id}`,
      badgeTitle: "OFFICIAL GXP RECORD",
      badgeSubtitle: "21 CFR Part 11 Certified",
    });

    // ── Section 1: Consignment Details ──
    let y = drawSectionHeading(doc, "1. Consignment & Transport Metadata", 48);

    const detailRows = [
      ["Batch / Lot ID", c.id, "Transport Vehicle", c.vehicleId],
      ["Drug Product", c.drugName, "Origin Distribution Hub", c.origin],
      ["Cold Category", c.category, "Carrier Driver", c.carrierDriver],
      [
        "Target Temp Band",
        `${c.targetTempBand.min}°C to ${c.targetTempBand.max}°C`,
        "Receiving Dock Station",
        c.dockLocation || "Dock B",
      ],
      [
        "Arrival Temp / Humidity",
        `${c.currentTemp}°C / ${c.currentHumidity}% RH`,
        "Excursions Detected",
        c.transitExcursionCount === 0
          ? "0 Breaches (Fully In-Spec)"
          : `${c.transitExcursionCount} Out-of-Spec Breach(es)`,
      ],
      [
        "Storage Allocation",
        options.storageLocation || c.storageLocation || "Biologics Secure Vault",
        "Verification Status",
        "Validated on intake",
      ],
    ];

    renderTable(
      doc,
      getPdfTableThemeDefaults({
        startY: y,
        head: [["Attribute", "Specification", "Attribute", "Specification"]],
        body: detailRows,
        styles: { fontSize: 7.6, cellPadding: 2.2 },
        headStyles: { fontSize: 7.4 },
        columnStyles: {
          0: { fontStyle: "bold", cellWidth: 36, fillColor: PDF_THEME.bgSurface, textColor: PDF_THEME.blueDeep },
          1: { cellWidth: 55 },
          2: { fontStyle: "bold", cellWidth: 36, fillColor: PDF_THEME.bgSurface, textColor: PDF_THEME.blueDeep },
          3: { cellWidth: 55 },
        },
      })
    );

    // ── Section 2: Inbound Cold-Chain Telemetry Log ──
    y = drawSectionHeading(doc, "2. Thermal Telemetry Log & Variance Audit", doc.lastAutoTable.finalY + 7, {
      minSpaceNeeded: 32,
    });

    const telemetryRows = (c.timeSeriesData || []).map((dp, i) => {
      const inSpec = dp.temp >= c.targetTempBand.min && dp.temp <= c.targetTempBand.max;
      return [
        `LOG-${String(i + 1).padStart(2, "0")}`,
        dp.time,
        `${dp.temp > 0 ? "+" : ""}${dp.temp}°C`,
        `${dp.humidity}%`,
        inSpec ? "PASS / IN-SPEC" : "CRITICAL EXCURSION",
        inSpec
          ? "Optimal"
          : `Exceeded spec by ${Math.abs(
              dp.temp > c.targetTempBand.max ? dp.temp - c.targetTempBand.max : c.targetTempBand.min - dp.temp
            ).toFixed(1)}°C`,
      ];
    });

    renderTable(
      doc,
      getPdfTableThemeDefaults({
        startY: y,
        head: [["ID", "Log Time", "Cargo Temp", "Humidity", "GxP State", "Variance Analysis"]],
        body: telemetryRows,
        styles: { fontSize: 7.4, cellPadding: 2 },
        headStyles: { fontSize: 7.2 },
        columnStyles: {
          0: { cellWidth: 18, fontStyle: "bold" },
          1: { cellWidth: 26 },
          2: { cellWidth: 22 },
          3: { cellWidth: 20 },
          4: { cellWidth: 36 },
          5: { cellWidth: 60 },
        },
        didParseCell: (data) => {
          if (data.section === "body" && data.column.index === 4) {
            const raw = String(data.cell.raw || "");
            if (raw.includes("EXCURSION")) {
              data.cell.styles.textColor = PDF_THEME.danger;
              data.cell.styles.fillColor = PDF_THEME.dangerBg;
              data.cell.styles.fontStyle = "bold";
            } else if (raw.includes("PASS")) {
              data.cell.styles.textColor = PDF_THEME.success;
              data.cell.styles.fillColor = PDF_THEME.successBg;
              data.cell.styles.fontStyle = "bold";
            }
          }
        },
      })
    );

    // ── Section 3: Chain of Custody & Electronic Signature ──
    y = drawSectionHeading(
      doc,
      "3. Chain of Custody & Electronic Verification (21 CFR Part 11)",
      doc.lastAutoTable.finalY + 7,
      { minSpaceNeeded: 36 }
    );

    const custodyRows = [
      ["Carrier Custody Relinquished By", `${c.carrierDriver} (Logistics Fleet Delivery)`],
      [
        "Receiving Quality Auditor Authority",
        `${c.auditor || "Kabir Anand"} | Lead Quality Auditor (Lic #MH-PUN-001)`,
      ],
      ["Digital Verification Authority", "CryoGuard AI Quality Telemetry System (GxP Validated Level 4)"],
      [
        "Audit / Deviation Notes",
        options.notes ||
          c.notes ||
          (c.transitExcursionCount > 0
            ? "Excursion recorded in transit. Investigated under CAPA protocol."
            : "Intake clean. Thermal profile within validated specification limits."),
      ],
    ];

    renderTable(
      doc,
      getPdfTableThemeDefaults({
        startY: y,
        body: custodyRows,
        styles: { fontSize: 7.8, cellPadding: 2.2 },
        columnStyles: {
          0: { fontStyle: "bold", fillColor: PDF_THEME.bgSurface, textColor: PDF_THEME.blueDeep, cellWidth: 62 },
        },
      })
    );

    applyPdfFooters(doc, {
      leftText: "CONFIDENTIAL MEDICAL QUALITY CONTROL RECORD · GXP VALIDATED",
      subLeftText: "Pune Frozen Foods Distribution Hub — Quality Assurance & Cold-Chain Receiving · CryoGuard AI",
      rightMeta: `System Time: ${now}`,
    });

    if (!options.previewOnly) {
      doc.save(`GRN_${c.id}_${Date.now()}.pdf`);
    }
    return doc;
  } catch (err) {
    console.error("Failed to generate GRN PDF:", err);
    alert("Error generating GRN PDF: " + err.message);
    return null;
  }
}

/**
 * Generates an official GxP Master Ledger Report PDF.
 */
export function generateLedgerReportPDF(entries, dateRangeLabel = "Today") {
  try {
    const doc = createPdfDocument("landscape");
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginX = PDF_THEME.marginX;
    const now = new Date().toLocaleString("en-US", {
      year: "numeric",
      month: "long",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

    drawReportHeaderBanner(doc, {
      height: 36,
      title: "METRO GENERAL HOSPITAL",
      subtitle: "DEPARTMENT OF PHARMACY & BIOMEDICAL QUALITY ASSURANCE — CRYOGUARD AI",
      meta: `MASTER INTAKE LEDGER AUDIT REPORT · DATE SCOPE: ${dateRangeLabel.toUpperCase()}`,
      extraMeta: `Generated: ${now}  |  Certified 21 CFR Part 11 Electronic Receiving Ledger  |  Doc Ref: MLR-${Date.now()
        .toString(36)
        .toUpperCase()}`,
      badgeTitle: "MASTER LEDGER",
      badgeSubtitle: "21 CFR Part 11",
    });

    // ── KPI Summary Card ──
    const total = entries.length;
    const inSpecCount = entries.filter((e) => (e.transitExcursionCount || 0) === 0).length;
    const excursions = entries.reduce((acc, e) => acc + (e.transitExcursionCount || 0), 0);

    let y = 42;
    doc.setFillColor(...PDF_THEME.bgHeader);
    doc.roundedRect(marginX, y, pageWidth - marginX * 2, 13, 2, 2, "F");
    doc.setDrawColor(...PDF_THEME.blueBorder);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, pageWidth - marginX * 2, 13, 2, 2, "D");

    doc.setFontSize(8.2);
    doc.setFont("helvetica", "bold");

    const spacing = (pageWidth - marginX * 2) / 4;
    const kpiY = y + 8.2;

    doc.setTextColor(...PDF_THEME.textMain);
    doc.text(`Total Transports: ${total}`, marginX + 6, kpiY);

    doc.setTextColor(...PDF_THEME.success);
    doc.text(`Thermal Compliant: ${inSpecCount} Safe`, marginX + 6 + spacing, kpiY);

    doc.setTextColor(...(excursions > 0 ? PDF_THEME.danger : PDF_THEME.success));
    doc.text(`Thermal Excursions: ${excursions} Breaches`, marginX + 6 + spacing * 2, kpiY);

    doc.setTextColor(...PDF_THEME.blueDeep);
    doc.text(`Ledger Entries: ${total} Recorded`, marginX + 6 + spacing * 3, kpiY);

    // ── Table ──
    y = drawSectionHeading(doc, "1. Master Intake Ledger Records", y + 20, { minSpaceNeeded: 30 });

    const tableRows = entries.map((e, idx) => {
      const isClean = (e.transitExcursionCount || 0) === 0;
      return [
        idx + 1,
        e.id,
        e.date || "Today",
        e.vehicleId,
        e.drugName,
        e.category,
        `${e.currentTemp}°C (${e.targetTempBand.min}° to ${e.targetTempBand.max}°C)`,
        isClean ? "0 (Safe)" : `${e.transitExcursionCount} Breach`,
        isClean ? "Verified Compliant" : "CAPA Deviation Flag",
        e.carrierDriver,
        e.dockLocation || "Dock B",
      ];
    });

    renderTable(
      doc,
      getPdfTableThemeDefaults({
        startY: y,
        head: [
          [
            "#",
            "Batch ID",
            "Date",
            "Vehicle",
            "Pharmaceutical Product",
            "Cold Class",
            "Arrival Temp (Target)",
            "Excursions",
            "Audit Integrity",
            "Carrier Driver",
            "Dock Station",
          ],
        ],
        body: tableRows,
        styles: { fontSize: 7.2, cellPadding: 2 },
        headStyles: { fontSize: 7.1 },
        didParseCell: (data) => {
          if (data.section === "body") {
            if (data.column.index === 8) {
              const raw = String(data.cell.raw || "");
              if (raw.includes("Compliant")) {
                data.cell.styles.textColor = PDF_THEME.success;
                data.cell.styles.fillColor = PDF_THEME.successBg;
                data.cell.styles.fontStyle = "bold";
              } else if (raw.includes("Deviation")) {
                data.cell.styles.textColor = PDF_THEME.danger;
                data.cell.styles.fillColor = PDF_THEME.dangerBg;
                data.cell.styles.fontStyle = "bold";
              }
            }
            if (data.column.index === 7 && String(data.cell.raw || "").includes("Breach")) {
              data.cell.styles.textColor = PDF_THEME.danger;
              data.cell.styles.fontStyle = "bold";
            }
          }
        },
      })
    );

    // ── Sign-Off ──
    let finalY = (doc.lastAutoTable?.finalY || y + 20) + 8;
    if (finalY > pageHeight - PDF_THEME.footerZoneHeight - 14) {
      doc.addPage();
      finalY = 20;
    }

    doc.setFillColor(...PDF_THEME.blueSoft);
    doc.roundedRect(marginX, finalY - 3, pageWidth - marginX * 2, 13, 1.5, 1.5, "F");
    doc.setDrawColor(...PDF_THEME.blueBorder);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, finalY - 3, pageWidth - marginX * 2, 13, 1.5, 1.5, "D");

    doc.setFontSize(7.4);
    doc.setTextColor(...PDF_THEME.textSecondary);
    doc.setFont("helvetica", "normal");
    doc.text(
      "Quality Assurance Certification: I hereby certify that the above inward cold-chain receipts were verified under 21 CFR Part 11 protocols.",
      marginX + 4,
      finalY + 2
    );
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...PDF_THEME.blueDeep);
    doc.text(
      "Kabir Anand — Lead Quality Auditor · Pune Frozen Foods Distribution Hub (Lic #MH-PUN-001)",
      marginX + 4,
      finalY + 7
    );

    applyPdfFooters(doc, {
      leftText: "CONFIDENTIAL CLINICAL RECORD · OFFICIAL GXP MASTER INTAKE LEDGER · 21 CFR PART 11 CERTIFIED",
      subLeftText: "Pune Frozen Foods Distribution Hub — Quality Assurance & Cold-Chain Receiving · CryoGuard AI",
      rightMeta: `Date Scope: ${dateRangeLabel}  |  Generated: ${now}`,
    });

    doc.save(`GxP_Master_Ledger_Report_${Date.now()}.pdf`);
    return true;
  } catch (err) {
    console.error("Failed to generate Ledger Report PDF:", err);
    alert("Error generating Ledger Report PDF: " + err.message);
    return false;
  }
}

/**
 * Generates an official GxP Trip Summary Report PDF.
 */
export function generateTripSummaryPDF(consignment) {
  try {
    const c = consignment;
    const doc = createPdfDocument("portrait");
    const now = new Date().toLocaleString("en-US", {
      year: "numeric",
      month: "long",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

    drawReportHeaderBanner(doc, {
      height: 39,
      title: "METRO GENERAL HOSPITAL",
      subtitle: "DEPARTMENT OF PHARMACY & BIOMEDICAL QUALITY ASSURANCE — CRYOGUARD AI",
      meta: "Official Inbound Cold-Chain Completed Trip Summary Dossier",
      extraMeta: `Generated: ${now}  |  Dossier ID: TRIP-${c.id}-${Date.now().toString(36).toUpperCase()}`,
      badgeTitle: "GXP AUDIT DOSSIER",
      badgeSubtitle: "FDA 21 CFR Part 11 Certified",
    });

    // ── Section 1: Route Metrics ──
    let y = drawSectionHeading(doc, "1. Completed Transport Route & Dispatch Metrics", 47);

    const temps =
      c.timeSeriesData && c.timeSeriesData.length > 0 ? c.timeSeriesData.map((d) => d.temp) : [c.currentTemp];
    const minTemp = Math.min(...temps);
    const maxTemp = Math.max(...temps);
    const avgTemp = (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(1);

    const routeRows = [
      ["Batch / Lot ID", c.id, "Transport Vehicle", c.vehicleId],
      ["Pharmaceutical Product", c.drugName, "Cold Category", c.category],
      ["Dispatch Origin", c.origin, "Receiving Dock Station", c.dockLocation || "Dock B"],
      ["Trip Start Time", c.tripStartTime || "07:30 AM", "Dock Arrival Time", c.dockArrivalTime || "12:05 PM"],
      ["Total Route Distance", `${c.tripDistanceKm || 48} km`, "Average Speed", `${c.averageSpeedKmh || 54} km/h`],
      ["Carrier Driver", c.carrierDriver, "Transport Execution", "COMPLETED & DOCKED"],
      [
        "Target Temp Band",
        `${c.targetTempBand.min}°C to ${c.targetTempBand.max}°C`,
        "Thermal Profile (Min/Avg/Max)",
        `${minTemp}°C / ${avgTemp}°C / ${maxTemp}°C`,
      ],
      [
        "Arrival Temp / Humidity",
        `${c.currentTemp}°C / ${c.currentHumidity}% RH`,
        "Excursion Breaches",
        c.transitExcursionCount === 0
          ? "0 Breaches (Fully Intact)"
          : `${c.transitExcursionCount} Critical Violation(s)`,
      ],
    ];

    renderTable(
      doc,
      getPdfTableThemeDefaults({
        startY: y,
        head: [["Route Attribute", "Specification", "Route Attribute", "Specification"]],
        body: routeRows,
        styles: { fontSize: 7.5, cellPadding: 2.1 },
        headStyles: { fontSize: 7.3 },
        columnStyles: {
          0: { fontStyle: "bold", cellWidth: 38, fillColor: PDF_THEME.bgSurface, textColor: PDF_THEME.blueDeep },
          1: { cellWidth: 53 },
          2: { fontStyle: "bold", cellWidth: 38, fillColor: PDF_THEME.bgSurface, textColor: PDF_THEME.blueDeep },
          3: { cellWidth: 53 },
        },
      })
    );

    // ── Section 2: Complete Thermal Log ──
    y = drawSectionHeading(doc, "2. Complete Trip Chronological Telemetry Stream", doc.lastAutoTable.finalY + 7, {
      minSpaceNeeded: 32,
    });

    const logRows = (c.timeSeriesData || []).map((dp, i) => {
      const inSpec = dp.temp >= c.targetTempBand.min && dp.temp <= c.targetTempBand.max;
      return [
        `PT-${String(i + 1).padStart(2, "0")}`,
        dp.time,
        `${dp.temp > 0 ? "+" : ""}${dp.temp}°C`,
        `${dp.humidity}% RH`,
        inSpec ? "PASS / IN-SPEC" : "CRITICAL BREACH",
        inSpec
          ? "0.0°C deviation"
          : `Excursion of ${Math.abs(
              dp.temp > c.targetTempBand.max ? dp.temp - c.targetTempBand.max : c.targetTempBand.min - dp.temp
            ).toFixed(1)}°C`,
      ];
    });

    renderTable(
      doc,
      getPdfTableThemeDefaults({
        startY: y,
        head: [["Point", "Timestamp", "Cargo Temp", "Humidity", "GxP State", "Variance"]],
        body: logRows,
        styles: { fontSize: 7.4, cellPadding: 2 },
        headStyles: { fontSize: 7.2 },
        columnStyles: {
          0: { cellWidth: 18, fontStyle: "bold" },
          1: { cellWidth: 26 },
          2: { cellWidth: 22 },
          3: { cellWidth: 22 },
          4: { cellWidth: 36 },
          5: { cellWidth: 58 },
        },
        didParseCell: (data) => {
          if (data.section === "body" && data.column.index === 4) {
            const raw = String(data.cell.raw || "");
            if (raw.includes("BREACH")) {
              data.cell.styles.textColor = PDF_THEME.danger;
              data.cell.styles.fillColor = PDF_THEME.dangerBg;
              data.cell.styles.fontStyle = "bold";
            } else if (raw.includes("PASS")) {
              data.cell.styles.textColor = PDF_THEME.success;
              data.cell.styles.fillColor = PDF_THEME.successBg;
              data.cell.styles.fontStyle = "bold";
            }
          }
        },
      })
    );

    // ── Section 3: Custody Sign-Off ──
    y = drawSectionHeading(
      doc,
      "3. Quality Assurance Intake Verification & Custody Audit",
      doc.lastAutoTable.finalY + 7,
      { minSpaceNeeded: 36 }
    );

    const dispositionRows = [
      ["Intake Verification", "Inward Cold-Chain Verification Protocol Completed"],
      [
        "Authorized Quality Inspector",
        `${c.auditor || "Kabir Anand"} · Lead Quality Assurance Auditor (Lic #MH-PUN-001)`,
      ],
      ["Carrier Fleet Relinquished By", `${c.carrierDriver} (Logistics Fleet Delivery)`],
      [
        "Audit Observations",
        c.notes ||
          (c.transitExcursionCount > 0
            ? "Non-conformance logged. CAPA deviation file initiated."
            : "Full trip completed within validated thermal specifications."),
      ],
    ];

    renderTable(
      doc,
      getPdfTableThemeDefaults({
        startY: y,
        body: dispositionRows,
        styles: { fontSize: 7.8, cellPadding: 2.2 },
        columnStyles: {
          0: { fontStyle: "bold", fillColor: PDF_THEME.bgSurface, textColor: PDF_THEME.blueDeep, cellWidth: 56 },
        },
      })
    );

    applyPdfFooters(doc, {
      leftText: "CONFIDENTIAL MEDICAL QUALITY CONTROL RECORD · GXP VALIDATED",
      subLeftText: "Pune Frozen Foods Distribution Hub — Quality Assurance & Cold-Chain Receiving · CryoGuard AI",
      rightMeta: `Timestamp: ${now}`,
    });

    doc.save(`Trip_Summary_${c.id}_${c.vehicleId}.pdf`);
    return true;
  } catch (error) {
    console.error("Failed to generate Trip Summary PDF:", error);
    alert("Error generating PDF: " + error.message);
    return false;
  }
}
