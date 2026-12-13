import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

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

export function drawReportHeaderBanner(doc, { height = 36, title, subtitle, meta }) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(3, 8, 20);
  doc.rect(0, 0, pageWidth, height, "F");
  doc.setFillColor(56, 189, 248);
  doc.rect(0, 0, pageWidth, 2.5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15.5);
  doc.setTextColor(241, 245, 249);
  doc.text(title, 14, 13.5);

  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(56, 189, 248);
    doc.text(subtitle, 14, 20.5);
  }

  if (meta) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    doc.setTextColor(148, 163, 184);
    doc.text(meta, 14, height - 7);
  }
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
