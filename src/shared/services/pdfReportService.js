import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * CryoGuard-AI PDF Brand Palette (Warm Beige Foundation + Very Light Blue Contrast)
 * Mirrors CSS design tokens from src/shared/styles/designTokens.css.
 */
export const PDF_THEME = {
  // Warm Ivory & Soft Beige surfaces
  bgMain: [248, 247, 242],      // #f8f7f2
  bgHeader: [241, 239, 231],    // #f1efe7
  bgCard: [255, 253, 248],      // #fffdf8
  bgSurface: [243, 241, 233],   // #f3f1e9
  bgInput: [250, 249, 245],     // #faf9f5

  // Very Light Blue & Powder Blue accents
  blueSoft: [234, 242, 250],    // #eaf2fa
  blueTint: [220, 234, 247],    // #dceaf7
  bluePrimary: [120, 157, 191], // #789dbf
  blueDeep: [82, 111, 140],     // #526f8c
  blueBorder: [197, 217, 236],  // #c5d9ec

  // Text hierarchy
  textMain: [56, 66, 61],       // #38423d
  textSecondary: [88, 97, 91],  // #58615b
  textMuted: [133, 139, 130],   // #858b82

  // Borders
  border: [234, 232, 223],      // #eae8df
  borderStrong: [216, 213, 202],// #d8d5ca

  // Muted Semantic Status colors
  success: [76, 119, 84],       // #4c7754
  successBg: [234, 243, 236],   // #eaf3ec
  warning: [140, 110, 53],      // #8c6e35
  warningBg: [249, 244, 231],   // #f9f4e7
  danger: [153, 79, 74],        // #994f4a
  dangerBg: [250, 236, 235],    // #faeceb

  // Standard page layout spacing (mm)
  marginX: 14,
  footerZoneHeight: 20,
};

/**
 * Normalizes jspdf-autotable invocation across ESM/CJS bundler builds.
 */
export function renderPdfTable(doc, options) {
  if (typeof autoTable === "function") {
    autoTable(doc, options);
  } else if (autoTable && typeof autoTable.default === "function") {
    autoTable.default(doc, options);
  } else if (typeof doc.autoTable === "function") {
    doc.autoTable(options);
  }
}

export function createPdfDocument(orientation = "portrait") {
  return new jsPDF({ orientation, unit: "mm", format: "a4" });
}

/**
 * Returns consistent jspdf-autotable styling using the beige + light blue brand theme.
 */
export function getPdfTableThemeDefaults(overrides = {}) {
  return {
    theme: "grid",
    margin: { left: PDF_THEME.marginX, right: PDF_THEME.marginX, top: 18, bottom: PDF_THEME.footerZoneHeight },
    ...overrides,
    styles: {
      font: "helvetica",
      fontSize: 8.2,
      cellPadding: 2.5,
      textColor: PDF_THEME.textMain,
      fillColor: PDF_THEME.bgCard,
      lineColor: PDF_THEME.borderStrong,
      lineWidth: 0.2,
      overflow: "linebreak",
      valign: "middle",
      ...(overrides.styles || {}),
    },
    headStyles: {
      fillColor: PDF_THEME.blueSoft,
      textColor: PDF_THEME.blueDeep,
      fontStyle: "bold",
      lineColor: PDF_THEME.blueBorder,
      lineWidth: 0.25,
      ...(overrides.headStyles || {}),
    },
    alternateRowStyles: {
      fillColor: PDF_THEME.bgMain,
      ...(overrides.alternateRowStyles || {}),
    },
  };
}

/**
 * Draws the standardized warm-beige & light-blue document header banner.
 */
export function drawReportHeaderBanner(
  doc,
  { height = 36, title, subtitle, meta, extraMeta, badgeTitle, badgeSubtitle }
) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = PDF_THEME.marginX;

  // Warm beige header surface
  doc.setFillColor(...PDF_THEME.bgHeader);
  doc.rect(0, 0, pageWidth, height, "F");

  // Subtle very-light-blue bottom strip inside header
  doc.setFillColor(...PDF_THEME.blueSoft);
  doc.rect(0, height - 1.5, pageWidth, 1.5, "F");

  // Top powder-blue accent bar
  doc.setFillColor(...PDF_THEME.bluePrimary);
  doc.rect(0, 0, pageWidth, 2.4, "F");

  // Header bottom border
  doc.setDrawColor(...PDF_THEME.blueBorder);
  doc.setLineWidth(0.3);
  doc.line(0, height, pageWidth, height);

  const hasBadge = Boolean(badgeTitle);
  const textMaxWidth = pageWidth - marginX * 2 - (hasBadge ? 56 : 0);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14.5);
  doc.setTextColor(...PDF_THEME.textMain);
  doc.text(String(title || "CryoGuard AI"), marginX, 12.5, { maxWidth: textMaxWidth });

  if (subtitle) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.4);
    doc.setTextColor(...PDF_THEME.blueDeep);
    doc.text(String(subtitle), marginX, 18.8, { maxWidth: textMaxWidth });
  }

  if (meta) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.6);
    doc.setTextColor(...PDF_THEME.textSecondary);
    doc.text(String(meta), marginX, extraMeta ? height - 10.5 : height - 6, {
      maxWidth: textMaxWidth,
    });
  }

  if (extraMeta) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.4);
    doc.setTextColor(...PDF_THEME.textMuted);
    doc.text(String(extraMeta), marginX, height - 5.5, { maxWidth: textMaxWidth });
  }

  if (hasBadge) {
    const badgeW = 48;
    const badgeH = 18;
    const badgeX = pageWidth - marginX - badgeW;
    const badgeY = 8;

    doc.setFillColor(...PDF_THEME.blueSoft);
    doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 2, 2, "F");
    doc.setDrawColor(...PDF_THEME.bluePrimary);
    doc.setLineWidth(0.35);
    doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 2, 2, "D");

    doc.setTextColor(...PDF_THEME.blueDeep);
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text(String(badgeTitle), badgeX + badgeW / 2, badgeY + 7.8, { align: "center" });

    if (badgeSubtitle) {
      doc.setFontSize(6.6);
      doc.setTextColor(...PDF_THEME.textSecondary);
      doc.setFont("helvetica", "normal");
      doc.text(String(badgeSubtitle), badgeX + badgeW / 2, badgeY + 13.2, { align: "center" });
    }
  }
}

/**
 * Draws a section heading with automatic page-break protection.
 * Returns the recommended Y coordinate for subsequent content.
 */
export function drawSectionHeading(doc, title, y, { minSpaceNeeded = 26, continuationTop = 18 } = {}) {
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = PDF_THEME.marginX;

  let nextY = y;
  if (nextY > pageHeight - PDF_THEME.footerZoneHeight - minSpaceNeeded) {
    doc.addPage();
    nextY = continuationTop;
  }

  // Powder-blue accent bar beside heading
  doc.setFillColor(...PDF_THEME.bluePrimary);
  doc.rect(marginX, nextY - 3.6, 1.4, 4.4, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...PDF_THEME.blueDeep);
  doc.text(String(title), marginX + 3.4, nextY);

  doc.setDrawColor(...PDF_THEME.border);
  doc.setLineWidth(0.25);
  doc.line(marginX, nextY + 1.8, pageWidth - marginX, nextY + 1.8);

  return nextY + 5.2;
}

/**
 * Applies uniform light-themed footers and accurate "Page X of Y" numbering across all pages.
 */
export function applyPdfFooters(doc, { leftText, subLeftText, rightMeta } = {}) {
  const totalPages = doc.internal.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = PDF_THEME.marginX;

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    doc.setDrawColor(...PDF_THEME.borderStrong);
    doc.setLineWidth(0.3);
    doc.line(marginX, pageHeight - 14.5, pageWidth - marginX, pageHeight - 14.5);

    doc.setFontSize(7.2);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...PDF_THEME.textSecondary);
    doc.text(
      String(leftText || "CryoGuard AI — Cold-Chain Monitoring & Quality Assurance"),
      marginX,
      pageHeight - 9.8
    );

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...PDF_THEME.blueDeep);
    doc.text(`Page ${page} of ${totalPages}`, pageWidth - marginX, pageHeight - 9.8, {
      align: "right",
    });

    if (subLeftText || rightMeta) {
      doc.setFontSize(6.5);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...PDF_THEME.textMuted);
      if (subLeftText) {
        doc.text(String(subLeftText), marginX, pageHeight - 5.4);
      }
      if (rightMeta) {
        doc.text(String(rightMeta), pageWidth - marginX, pageHeight - 5.4, { align: "right" });
      }
    }
  }
}

/**
 * Generates and downloads a Driver Shipment Summary PDF from the Worker/Driver portal.
 */
export function downloadDriverShipmentPdf(shipment = {}, worker = null) {
  const pdf = createPdfDocument("portrait");
  const generatedAt = new Date().toLocaleString("en-IN");

  drawReportHeaderBanner(pdf, {
    height: 36,
    title: "CryoGuard AI",
    subtitle: "DRIVER SHIPMENT & COLD-CHAIN SUMMARY",
    meta: `Shipment ID: ${shipment.id || "—"}  |  Generated: ${generatedAt}`,
    badgeTitle: "DRIVER RECORD",
    badgeSubtitle: worker?.id || "Fleet Carrier",
  });

  let y = drawSectionHeading(pdf, "1. Assignment & Thermal Summary", 45);

  const safeRange =
    shipment.minTemp != null || shipment.maxTemp != null
      ? `${shipment.minTemp ?? "—"}°C to ${shipment.maxTemp ?? "—"}°C`
      : "—";

  const rows = [
    ["Shipment ID", shipment.id || "—"],
    ["Assigned Driver", `${worker?.name || "Driver"} (${worker?.id || "—"})`],
    ["Cargo", shipment.cargo || "—"],
    ["Route", shipment.route || "—"],
    ["Vehicle", shipment.vehicle || "—"],
    ["Safe Temperature Range", safeRange],
    ["Current Temperature", shipment.temperature != null ? `${shipment.temperature}°C` : "—"],
    ["Delivery Status", shipment.status || "—"],
    ["Receiving Disposition", shipment.receiverDisposition || "PENDING"],
    ["Started", shipment.started || "—"],
  ];

  renderPdfTable(
    pdf,
    getPdfTableThemeDefaults({
      startY: y,
      head: [["Field", "Recorded Detail"]],
      body: rows,
      styles: { fontSize: 9, cellPadding: 2.8 },
      columnStyles: {
        0: { fontStyle: "bold", cellWidth: 58, fillColor: PDF_THEME.bgSurface, textColor: PDF_THEME.blueDeep },
      },
    })
  );

  applyPdfFooters(pdf, {
    leftText: "CryoGuard AI — Driver Portal Dispatch Summary",
    subLeftText: worker?.companyName ? `${worker.companyName} · Cold-Chain Carrier Record` : "Cold-Chain Carrier Record",
    rightMeta: `Generated: ${generatedAt}`,
  });

  pdf.save(`${shipment.id || "driver"}-driver-summary.pdf`);
  return true;
}

export function exportRowsToCSV(filename, rows) {
  const processRow = (row) =>
    row
      .map((val) => {
        let v = val === null || val === undefined ? "" : String(val);
        if (v.includes(",") || v.includes('"') || v.includes("\n")) {
          v = `"${v.replace(/"/g, '""')}"`;
        }
        return v;
      })
      .join(",");

  const csvContent = "data:text/csv;charset=utf-8," + rows.map(processRow).join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
