function formatAmount(amount) {
    return Number(amount || 0).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value == null || value === "" ? "-" : value;
}

let currentInvoice = null;

function loadInvoicePreview() {
    const invoiceData = sessionStorage.getItem("currentInvoice");

    if (!invoiceData) {
        alert("No invoice data found. Please create an invoice first.");
        window.location.href = "create-invoice.html";
        return;
    }

    try {
        currentInvoice = JSON.parse(invoiceData);
    } catch (e) {
        alert("Unable to load invoice data.");
        window.location.href = "create-invoice.html";
        return;
    }

    const invoice = currentInvoice;

    setText("previewInvoiceNumber", invoice.invoiceNumber);
    setText("previewCustomerName", invoice.customerName);
    setText("previewAddress", invoice.address);
    setText("previewPhone", invoice.phone);
    setText("previewDate", invoice.date);

    const statusEl = document.getElementById("previewStatus");
    if (statusEl) {
        const isEdited = invoice.status === "EDITED";
        statusEl.textContent = isEdited ? "EDITED" : "ORIGINAL";
        statusEl.className = "preview-status " + (isEdited ? "edited" : "original");
    }

    const itemContainer = document.getElementById("previewItems");
    itemContainer.innerHTML = "";
    (invoice.items || []).forEach(item => {
        const row = document.createElement("tr");
        const description = document.createElement("td");
        const feet = document.createElement("td");
        const price = document.createElement("td");
        const total = document.createElement("td");

        description.textContent = item.description;
        feet.textContent = item.feet;
        price.textContent = formatAmount(item.price);
        total.textContent = formatAmount(item.total);

        row.append(description, feet, price, total);
        itemContainer.appendChild(row);
    });

    setText("previewGrandTotal", formatAmount(invoice.grandTotal));
    setText("previewDiscount", "LKR " + formatAmount(invoice.discount));
    setText("previewAdvanced", "LKR " + formatAmount(invoice.advanced));
    setText("previewSubTotal", "LKR " + formatAmount(invoice.subTotal));

    // Edit button
    const editBtn = document.getElementById("editInvoiceBtn");
    if (editBtn) {
        editBtn.addEventListener("click", () => {
            sessionStorage.setItem("editingInvoice", JSON.stringify(invoice));
            window.location.href = "create-invoice.html";
        });
    }

    const backBtn = document.getElementById("backToFormBtn");
    if (backBtn) {
        backBtn.addEventListener("click", () => {
            sessionStorage.removeItem("editingInvoice");
            window.location.href = "invoice-history.html";
        });
    }

    try {
        const settings = JSON.parse(localStorage.getItem("rskSettings") || "{}");
        if (settings.businessName) {
            setText("previewBusinessName", settings.businessName);
        }
        if (settings.phone) {
            setText("previewBusinessPhone", settings.phone);
        }
        if (settings.whatsapp) {
            setText("previewBusinessWhatsapp", settings.whatsapp);
        }
        if (settings.footer) {
            setText("previewFooter", settings.footer);
        }
    } catch (e) {
        console.error("Unable to apply settings", e);
    }

    const printBtn = document.getElementById("printInvoiceBtn");
    if (printBtn) {
        printBtn.addEventListener("click", () => window.print());
    }

    const pdfBtn = document.getElementById("downloadPdfBtn");
    if (pdfBtn) {
        pdfBtn.addEventListener("click", () => {
            if (typeof downloadInvoicePdf === "function") {
                downloadInvoicePdf(invoice);
            } else {
                window.print();
            }
        });
    }
}

// Scale the A4 sheet to fit narrow screens for on-screen viewing only.
// Print and PDF generation always use the strict 210mm x 297mm layout.
function fitInvoiceToScreen() {
    const page = document.querySelector(".invoice-page");
    if (!page) return;
    const a4WidthPx = (210 / 25.4) * 96;
    const available = Math.max(240, document.documentElement.clientWidth - 20);
    page.style.zoom = String(Math.min(1, available / a4WidthPx));
}

window.addEventListener("resize", fitInvoiceToScreen);
window.addEventListener("beforeprint", function () {
    const page = document.querySelector(".invoice-page");
    if (page) page.style.zoom = "";
});
window.addEventListener("afterprint", fitInvoiceToScreen);

loadInvoicePreview();
fitInvoiceToScreen();
