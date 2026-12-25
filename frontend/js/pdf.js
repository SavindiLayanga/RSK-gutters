// Lightweight, dependency-free PDF generator for RSK Gutters invoices.
// Produces a valid A4 PDF (Helvetica / Helvetica-Bold) and triggers a download.

(function (global) {
  const PAGE_WIDTH = 595.28;
  const PAGE_HEIGHT = 841.89;

  function escapePdfText(value) {
    return String(value == null ? "" : value)
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)")
      .replace(/[^\x20-\x7E]/g, "-"); // standard Helvetica is WinAnsi; replace unsupported chars
  }

  function formatAmount(amount) {
    return Number(amount || 0).toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatDate(date) {
    if (!date) return "-";
    const d = new Date(date + "T00:00:00");
    if (Number.isNaN(d.getTime())) return String(date);
    return d.toLocaleDateString("en-GB");
  }

  function wrapText(text, maxChars) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let line = "";
    words.forEach((word) => {
      if ((line + " " + word).trim().length > maxChars) {
        if (line) lines.push(line.trim());
        line = word;
      } else {
        line = (line + " " + word).trim();
      }
    });
    if (line) lines.push(line.trim());
    return lines.length ? lines : [""];
  }

  function getSettings() {
    try {
      return JSON.parse(localStorage.getItem("rskSettings") || "{}");
    } catch (e) {
      return {};
    }
  }

  function buildInvoicePdfOps(invoice) {
    const ops = [];
    const settings = getSettings();
    const businessName = settings.businessName || "RSK GUTTERS";
    const phone = settings.phone || "077 0095180 / 074 4063752";
    const email = settings.email || phone;
    const footer = settings.footer || "(c) 2026 RSK Gutters. All Rights Reserved.";
    const left = 40;
    const right = PAGE_WIDTH - 40;
    let y = PAGE_HEIGHT - 45;

    const text = (x, yPos, str, size, bold) => {
      const font = bold ? "/F2" : "/F1";
      ops.push(`BT ${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${yPos.toFixed(2)} Tm (${escapePdfText(str)}) Tj ET`);
    };
    const rightText = (x, yPos, str, size, bold) => {
      const font = bold ? "/F2" : "/F1";
      const width = String(str).length * size * (bold ? 0.55 : 0.50);
      text(x - width, yPos, str, size, bold);
    };
    const line = (x1, y1, x2, y2, width) => {
      ops.push(`${width || 0.6} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    };

    // Header
    text(left, y, businessName.toUpperCase(), 22, true);
    y -= 16;
    text(left, y, "Invoice Management", 9, false);
    rightText(right, y + 8, phone, 9, true);
    y -= 13;
    rightText(right, y + 8, email, 9, false);
    y -= 14;
    line(left, y, right, y, 1.5);
    y -= 22;

    // Title and metadata
    text(left, y, "INVOICE", 20, true);
    rightText(right, y, invoice.invoiceNumber || "-", 11, true);
    y -= 18;
    rightText(right, y, "Date: " + formatDate(invoice.date), 9, false);
    rightText(right, y - 13, "Status: " + (invoice.status === "EDITED" ? "EDITED" : "ORIGINAL"), 9, false);
    y -= 30;

    // Customer details
    text(left, y, "CUSTOMER NAME: " + (invoice.customerName || "-"), 10, true);
    y -= 15;
    wrapText("ADDRESS: " + (invoice.address || "-"), 75).forEach((l) => {
      text(left, y, l, 9, false);
      y -= 13;
    });
    text(left, y, "CONTACT NUMBER: " + (invoice.phone || "-"), 9, false);
    y -= 25;

    // Table header
    const colDesc = left;
    const colFeet = left + 260;
    const colPrice = left + 335;
    const colTotal = right;
    line(left, y + 8, right, y + 8, 0.8);
    text(colDesc, y, "ITEM", 9, true);
    rightText(colFeet + 45, y, "FEET", 9, true);
    rightText(colPrice + 60, y, "PRICE", 9, true);
    rightText(colTotal, y, "TOTAL", 9, true);
    line(left, y - 6, right, y - 6, 0.8);
    y -= 21;

    const items = Array.isArray(invoice.items) ? invoice.items : [];
    items.forEach((item) => {
      if (y < 110) return; // avoid overflow; support simple single page
      wrapText(item.description || "-", 42).forEach((l, idx) => {
        text(colDesc, y, l, 9, false);
        if (idx === 0) {
          rightText(colFeet + 45, y, String(item.feet), 9, false);
          rightText(colPrice + 60, y, formatAmount(item.price), 9, false);
          rightText(colTotal, y, formatAmount(item.total), 9, false);
        }
        y -= 13;
      });
    });

    line(left, y + 4, right, y + 4, 0.8);
    y -= 12;
    rightText(colTotal, y, "TOTAL: " + formatAmount(invoice.grandTotal), 11, true);
    y -= 26;

    // Payment summary
    text(right - 195, y, "DISCOUNT:", 9, false);
    rightText(right, y, "LKR " + formatAmount(invoice.discount), 9, false);
    y -= 16;
    text(right - 195, y, "ADVANCED:", 9, false);
    rightText(right, y, "LKR " + formatAmount(invoice.advanced), 9, false);
    y -= 16;
    line(right - 195, y + 6, right, y + 6, 0.6);
    text(right - 195, y, "SUB TOTAL:", 10, true);
    rightText(right, y, "LKR " + formatAmount(invoice.subTotal), 10, true);
    y -= 45;

    // Signature
    line(left, y, left + 160, y, 0.8);
    text(left + 20, y - 12, "CUSTOMER SIGNATURE", 9, false);

    // Footer
    text(left, 40, footer, 8, false);

    return ops.join("\n");
  }

  function makePdf(ops) {
    const objects = [];
    objects.push("<< /Type /Catalog /Pages 2 0 R >>");
    objects.push("<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>`);
    objects.push(`<< /Length ${ops.length} >>\nstream\n${ops}\nendstream`);
    objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
    objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach((body, index) => {
      offsets.push(pdf.length);
      pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    });

    const xrefPos = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
      pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

    return new Blob([pdf], { type: "application/pdf" });
  }

  function downloadInvoicePdf(invoice) {
    if (!invoice) return;
    const ops = buildInvoicePdfOps(invoice);
    const blob = makePdf(ops);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = (invoice.invoiceNumber || "invoice") + ".pdf";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  global.downloadInvoicePdf = downloadInvoicePdf;
})(window);
