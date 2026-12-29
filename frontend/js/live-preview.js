// Renders live invoice preview updates sent from the Create Invoice form.
(function () {
  function formatAmount(amount) {
    return Number(amount || 0).toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value == null || value === "" ? "-" : String(value);
  }

  function applySettings(settings) {
    if (!settings || typeof settings !== "object") return;
    if (settings.businessName) setText("previewBusinessName", settings.businessName);
    if (settings.phone) setText("previewBusinessPhone", settings.phone);
    if (settings.whatsapp) setText("previewBusinessWhatsapp", settings.whatsapp);
    if (settings.footer) setText("previewFooter", settings.footer);
  }

  function render(invoice, settings) {
    setText("previewInvoiceNumber", invoice.invoiceNumber || "DRAFT");
    setText("previewCustomerName", invoice.customerName);
    setText("previewAddress", invoice.address);
    setText("previewPhone", invoice.phone);
    setText("previewDate", invoice.date);

    const statusEl = document.getElementById("previewStatus");
    if (statusEl) {
      const edited = invoice.status === "EDITED";
      statusEl.textContent = edited ? "EDITED" : "ORIGINAL";
      statusEl.className = "preview-status " + (edited ? "edited" : "original");
    }

    const container = document.getElementById("previewItems");
    if (container) {
      container.innerHTML = "";
      (Array.isArray(invoice.items) ? invoice.items : []).forEach((item) => {
        const row = document.createElement("tr");
        const cells = [
          item.description,
          item.feet,
          formatAmount(item.price),
          formatAmount(item.total)
        ];
        cells.forEach((value) => {
          const td = document.createElement("td");
          td.textContent = value == null || value === "" ? "-" : String(value);
          row.appendChild(td);
        });
        container.appendChild(row);
      });
    }

    setText("previewGrandTotal", formatAmount(invoice.grandTotal));
    setText("previewDiscount", "LKR " + formatAmount(invoice.discount));
    setText("previewAdvanced", "LKR " + formatAmount(invoice.advanced));
    setText("previewSubTotal", "LKR " + formatAmount(invoice.subTotal));

    applySettings(settings);
  }

  window.addEventListener("message", function (event) {
    const data = event.data;
    if (!data || data.type !== "RSK_PREVIEW_DATA" || !data.invoice) return;
    render(data.invoice, data.settings);
  });

  // Allow the parent to request the latest data (e.g. after iframe load)
  window.parent.postMessage({ type: "RSK_PREVIEW_READY" }, "*");
})();
