// Dependency-free A4 PDF generator for RSK Gutters invoices.
// Uses the same A4 geometry and top/bottom artwork as the invoice preview.

(function (global) {
  const PAGE_WIDTH = 595.32;
  const PAGE_HEIGHT = 841.92;

  function escapePdfText(value) {
    return String(value == null ? "" : value)
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)")
      .replace(/[^\x20-\x7E]/g, "-"); // standard Helvetica is WinAnsi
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

  function truncate(text, maxChars) {
    const s = String(text == null ? "" : text);
    return s.length > maxChars ? s.slice(0, maxChars - 2) + ".." : s;
  }

  function getSettings() {
    try {
      return JSON.parse(localStorage.getItem("rskSettings") || "{}");
    } catch (e) {
      return {};
    }
  }

  function getImages() {
    return global.RSK_INVOICE_IMAGES || {};
  }

  function base64ToBytes(dataUrl) {
    if (!dataUrl) return null;
    try {
      const b64 = String(dataUrl).split(",")[1] || "";
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    } catch (e) {
      return null;
    }
  }

  function buildInvoicePdfOps(invoice) {
    const ops = [];
    const settings = getSettings();
    const businessName = settings.businessName || "RSK GUTTERS";
    const phone = settings.phone || "077 0095180 / 074 4063752";
    const whatsapp = settings.whatsapp || settings.phone || "077 0095180 / 074 4063752";
    const footer = settings.footer || "(c) 2026 RSK Gutters. All Rights Reserved.";

    const text = (x, yPos, str, size, bold, color) => {
      const font = bold ? "/F2" : "/F1";
      const g = color == null ? "0" : color;
      ops.push(`BT ${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${yPos.toFixed(2)} Tm ${g} g (${escapePdfText(str)}) Tj ET`);
    };
    const rightText = (x, yPos, str, size, bold, color) => {
      const font = bold ? "/F2" : "/F1";
      const width = String(str).length * size * (bold ? 0.55 : 0.50);
      text(x - width, yPos, str, size, bold, color);
    };
    const line = (x1, y1, x2, y2, width, gray) => {
      const g = gray == null ? "0" : gray;
      ops.push(`${g} g ${width || 0.6} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    };
    const rect = (x, yPos, w, h, fillGray, strokeGray) => {
      if (fillGray != null) ops.push(`${fillGray} g ${x.toFixed(2)} ${yPos.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
      if (strokeGray != null) ops.push(`${strokeGray} G 0.6 w ${x.toFixed(2)} ${yPos.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
    };
    const circle = (cx, cy, r, gray) => {
      const k = 0.55228475 * r;
      ops.push(
        `${gray == null ? "0.08" : gray} g ` +
        `${(cx + r).toFixed(2)} ${cy.toFixed(2)} m ` +
        `${(cx + r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy + r).toFixed(2)} ${cx.toFixed(2)} ${(cy + r).toFixed(2)} c ` +
        `${(cx - k).toFixed(2)} ${(cy + r).toFixed(2)} ${(cx - r).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - r).toFixed(2)} ${cy.toFixed(2)} c ` +
        `${(cx - r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy - r).toFixed(2)} ${cx.toFixed(2)} ${(cy - r).toFixed(2)} c ` +
        `${(cx + k).toFixed(2)} ${(cy - r).toFixed(2)} ${(cx + r).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + r).toFixed(2)} ${cy.toFixed(2)} c h f`
      );
    };

    // --- Artwork (exact reference PDF placement) ---
    // Logo: x=19.1pt, y=687.62pt, 280.99 x 135.55pt
    ops.push("q 280.99 0 0 135.55 19.1 687.62 cm /ImLogo Do Q");
    // Bottom decorative band: x=0, y=2.71pt, 595.32 x 117.2pt
    ops.push("q 595.32 0 0 117.2 0 2.71 cm /ImBottom Do Q");
    // Top decorative band: x=286.2pt, y=768.47pt, 309.12 x 73.45pt
    ops.push("q 309.12 0 0 73.45 286.2 768.47 cm /ImTop Do Q");

    // --- Contact details (below top band) ---
    const contactRows = [
      ["T", phone],
      ["W", whatsapp],
      ["f", businessName]
    ];
    contactRows.forEach((row, i) => {
      const cy = 758 - i * 19;
      circle(383, cy, 10, "0.08");
      text(379.8, cy - 3.2, row[0], 9, true, "1");
      text(406, cy - 3.2, truncate(row[1], 36), 9, true, "0.1");
    });

    // --- INVOICE title ---
    line(34.75, 662.3, 558.05, 662.3, 1.1, "0.55");
    rect(212.55, 650.7, 174.1, 28.45, "0.08");
    text(258, 659.5, "INVOICE", 18, true, "1");
    text(230, 641, invoice.invoiceNumber || "-", 9, true, "0.3");
    rightText(365, 641, invoice.status === "EDITED" ? "EDITED" : "ORIGINAL", 9, true, "0.3");

    // --- Customer details ---
    let y = 607.5;
    text(36, y, "CUSTOMER NAME : " + truncate(invoice.customerName, 62), 10, true, "0.1");
    y -= 20.5;
    text(36, y, "ADDRESS : " + truncate(invoice.address, 62), 9.5, false, "0.1");
    y -= 20.5;
    text(36, y, "CONTACT NUMBER : " + truncate(invoice.phone, 45), 9.5, false, "0.1");
    y -= 20.5;
    text(36, y, "DATE : " + formatDate(invoice.date), 9.5, false, "0.1");

    // --- Items table (matches reference column boundaries) ---
    const colX = [36, 256.37, 364.39, 461.86, 554.5];
    const tableTop = 511.15;
    const headerH = 36.6;
    const headerBottom = tableTop - headerH; // 474.55
    rect(colX[0], headerBottom, colX[4] - colX[0], headerH, "0.149");
    text(41.64, 489.43, "ITEM", 10, true, "1");
    rightText(359.11, 489.43, "FEET", 10, true, "1");
    rightText(456.58, 489.43, "PRICE", 10, true, "1");
    rightText(549.34, 489.43, "TOTAL", 10, true, "1");

    const items = Array.isArray(invoice.items) ? invoice.items : [];
    const rowCount = items.length + 1; // + total row
    const minBottom = 325;
    const rowH = Math.max(10, Math.min(15.6, (headerBottom - minBottom) / Math.max(rowCount, 1)));
    const maxRows = Math.floor((headerBottom - minBottom) / rowH);
    const shown = items.slice(0, Math.max(0, maxRows - 1));

    colX.forEach((x) => line(x, headerBottom, x, headerBottom - shown.length * rowH - rowH, 0.5, "0.6"));
    shown.forEach((item, idx) => {
      const ry = headerBottom - idx * rowH - rowH + rowH * 0.32;
      line(colX[0], headerBottom - (idx + 1) * rowH, colX[4], headerBottom - (idx + 1) * rowH, 0.5, "0.78");
      text(41.64, ry, truncate(item.description, 42), 9, false, "0.1");
      rightText(359.11, ry, String(item.feet == null ? "-" : item.feet), 9, false, "0.1");
      rightText(456.58, ry, formatAmount(item.price), 9, false, "0.1");
      rightText(549.34, ry, formatAmount(item.total), 9, false, "0.1");
    });
    const totalY = headerBottom - shown.length * rowH - rowH + rowH * 0.32;
    rightText(456.58, totalY, "TOTAL", 10, true, "0.1");
    rightText(549.34, totalY, formatAmount(invoice.grandTotal), 10, true, "0.1");

    // --- Payment summary ---
    const summaryRows = [
      ["DISCOUNT :", "LKR " + formatAmount(invoice.discount), false],
      ["ADVANCED :", "LKR " + formatAmount(invoice.advanced), false],
      ["SUB TOTAL :", "LKR " + formatAmount(invoice.subTotal), true]
    ];
    const sumY = [290.05, 269.65, 249.48];
    summaryRows.forEach((row, i) => {
      const sy = sumY[i] || 249.48 - (i - 2) * 20.15;
      rect(360.45, sy, 194.7, 20.15, null, "0.67");
      text(368.23, sy + 5.2, row[0], row[2] ? 11 : 10, row[2], "0.35");
      rightText(549.34, sy + 5.2, row[1], row[2] ? 11 : 10, row[2], "0.35");
    });

    // --- Customer signature ---
    line(36, 170, 163, 170, 1, "0.25");
    text(46, 155, "CUSTOMER SIGNATURE", 9, false, "0.35");

    // --- Footer (just above bottom band) ---
    const footerWidth = footer.length * 8 * 0.5;
    text((PAGE_WIDTH - footerWidth) / 2, 132, footer, 8, false, "0.45");

    return ops.join("\n");
  }

  function latinBytes(str) {
    const bytes = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i) & 0xff;
    return bytes;
  }

  function concatBytes(parts) {
    let total = 0;
    parts.forEach((p) => (total += p.length));
    const out = new Uint8Array(total);
    let offset = 0;
    parts.forEach((p) => {
      out.set(p, offset);
      offset += p.length;
    });
    return out;
  }

  function makePdf(ops, images) {
    const logo = base64ToBytes(images.logo);
    const top = base64ToBytes(images.top);
    const bottom = base64ToBytes(images.bottom);

    const content = latinBytes(ops);
    const encoder = new TextEncoder();
    const objects = [];
    objects.push(encoder.encode("<< /Type /Catalog /Pages 2 0 R >>"));
    objects.push(encoder.encode("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"));
    objects.push(encoder.encode(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
      `/Resources << /Font << /F1 5 0 R /F2 6 0 R >> ` +
      `/XObject << /ImLogo 7 0 R /ImTop 8 0 R /ImBottom 9 0 R >> >> /Contents 4 0 R >>`
    ));
    objects.push(concatBytes([encoder.encode(`<< /Length ${content.length} >>\nstream\n`), content, encoder.encode("\nendstream")]));
    objects.push(encoder.encode("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"));
    objects.push(encoder.encode("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"));

    const imageDefs = [
      { bytes: logo, width: 860, height: 415 },
      { bytes: top, width: 414, height: 98 },
      { bytes: bottom, width: 794, height: 116 }
    ];
    // Always emit three image objects (1x1 placeholder if artwork missing)
    const placeholder = latinBytes("");
    imageDefs.forEach((img) => {
      const bytes = img.bytes || placeholder;
      objects.push(concatBytes([
        encoder.encode(
          `<< /Type /XObject /Subtype /Image /Width ${img.width} /Height ${img.height} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`
        ),
        bytes,
        encoder.encode("\nendstream")
      ]));
    });

    const chunks = [encoder.encode("%PDF-1.4\n")];
    const offsets = [0];
    let pos = chunks[0].length;
    objects.forEach((body, index) => {
      offsets.push(pos);
      const header = encoder.encode(`${index + 1} 0 obj\n`);
      const footer = encoder.encode("\nendobj\n");
      chunks.push(header, body, footer);
      pos += header.length + body.length + footer.length;
    });

    const xrefPos = pos;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
      xref += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
    }
    xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
    chunks.push(encoder.encode(xref));

    return new Blob(chunks, { type: "application/pdf" });
  }

  function downloadInvoicePdf(invoice) {
    if (!invoice) return;
    const ops = buildInvoicePdfOps(invoice);
    const blob = makePdf(ops, getImages());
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
