const historyBody = document.getElementById("invoiceHistoryBody");

const searchInput = document.getElementById("searchInvoice");
const statusFilter = document.getElementById("statusFilter");
const dateFilter = document.getElementById("dateFilter");
const clearFiltersBtn = document.getElementById("clearFilters");

function getInvoices() {
    try {
        const parsed = JSON.parse(localStorage.getItem("invoices") || "[]");
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error("Unable to read invoices:", error);
        return [];
    }
}

function saveInvoices(invoices) {
    localStorage.setItem("invoices", JSON.stringify(invoices));
}

function formatAmount(amount) {
    return "Rs. " + Number(amount || 0).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatDate(date) {
    if (!date) return "-";
    const parsedDate = new Date(date + "T00:00:00");
    if (Number.isNaN(parsedDate.getTime())) return "-";
    return parsedDate.toLocaleDateString("en-GB");
}

function formatEditedDate(date) {
    if (!date) return "-";
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) return "-";
    return parsedDate.toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function renderColorsCell(invoice, cell) {
    const catalog = window.RskItemCatalog;
    const items = Array.isArray(invoice.items) ? invoice.items : [];
    const groups = new Map();

    items.forEach((item) => {
        const color = item && item.color ? String(item.color).trim() : "";
        if (!color) return;
        if (!groups.has(color)) groups.set(color, []);
        groups.get(color).push(item.description || "-");
    });

    if (groups.size === 0) {
        cell.textContent = "-";
        cell.className = "no-edit";
        return;
    }

    cell.className = "colors-cell";

    const detail = items
        .filter((item) => item && item.color)
        .map((item) => (item.description || "-") + " : " + item.color)
        .join(", ");

    const order = catalog ? catalog.COLORS.map((c) => c.name) : ["Maroon", "Black", "Silver"];
    const sortedColors = Array.from(groups.keys()).sort((a, b) => {
        const ai = order.indexOf(a);
        const bi = order.indexOf(b);
        if (ai === -1 && bi === -1) return a.localeCompare(b);
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
    });

    sortedColors.forEach((color) => {
        const entry = catalog ? catalog.findColor(color) : null;
        const badge = document.createElement("span");
        badge.className = "color-badge";
        badge.title = groups.get(color).map((desc) => desc + " - " + color).join("\n");

        const dot = document.createElement("i");
        dot.className = "color-dot";
        dot.style.backgroundColor = entry ? entry.hex : "#888";

        const label = document.createElement("span");
        label.textContent = color + " (" + groups.get(color).length + ")";

        badge.appendChild(dot);
        badge.appendChild(label);
        cell.appendChild(badge);
    });

    if (detail) {
        const note = document.createElement("div");
        note.className = "color-detail";
        note.textContent = detail;
        note.title = detail;
        cell.appendChild(note);
    }
}

function updateStatistics(invoices) {
    const original = invoices.filter(invoice => invoice.status !== "EDITED").length;
    const edited = invoices.filter(invoice => invoice.status === "EDITED").length;
    const totalValue = invoices.reduce((sum, invoice) => sum + Number(invoice.grandTotal || 0), 0);

    document.getElementById("totalInvoices").textContent = invoices.length;
    document.getElementById("originalInvoices").textContent = original;
    document.getElementById("editedInvoices").textContent = edited;
    document.getElementById("totalValue").textContent = formatAmount(totalValue);
}

function renderInvoices() {
    const invoices = getInvoices();
    const searchValue = searchInput.value.toLowerCase().trim();
    const selectedStatus = statusFilter.value;
    const selectedDate = dateFilter.value;

    const filteredInvoices = invoices.filter(invoice => {
        const matchesSearch =
            String(invoice.invoiceNumber || "").toLowerCase().includes(searchValue) ||
            String(invoice.customerName || "").toLowerCase().includes(searchValue);

        const matchesStatus = selectedStatus === "all" || invoice.status === selectedStatus;
        const matchesDate = !selectedDate || invoice.date === selectedDate;

        return matchesSearch && matchesStatus && matchesDate;
    });

    historyBody.replaceChildren();

    if (filteredInvoices.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 9;
        cell.className = "empty-history";
        cell.textContent = "No invoices found.";
        row.appendChild(cell);
        historyBody.appendChild(row);
    } else {
        filteredInvoices.forEach(invoice => {
            const row = document.createElement("tr");

            const values = [
                invoice.invoiceNumber || "-",
                invoice.customerName || "-",
                formatDate(invoice.date),
                formatAmount(invoice.grandTotal),
            ];

            values.forEach((value, index) => {
                const cell = document.createElement("td");
                cell.textContent = value;
                if (index === 0) cell.className = "invoice-number";
                if (index === 3) cell.className = "invoice-amount";
                row.appendChild(cell);
            });

            // Status
            const statusCell = document.createElement("td");
            const badge = document.createElement("span");
            const isEdited = invoice.status === "EDITED";
            badge.className = isEdited ? "status-badge status-edited" : "status-badge status-original";
            badge.textContent = isEdited ? "EDITED" : "ORIGINAL";
            statusCell.appendChild(badge);
            row.appendChild(statusCell);

            // Last Edited
            const editedCell = document.createElement("td");
            editedCell.textContent = formatEditedDate(invoice.updatedAt);
            editedCell.className = isEdited ? "last-edited" : "no-edit";
            row.appendChild(editedCell);

            // Colors (internal only; never printed on the invoice)
            const colorsCell = document.createElement("td");
            renderColorsCell(invoice, colorsCell);
            row.appendChild(colorsCell);

            // Actions
            const actionCell = document.createElement("td");
            const actions = document.createElement("div");
            actions.className = "action-buttons";

            const viewButton = document.createElement("button");
            viewButton.type = "button";
            viewButton.className = "action-btn";
            viewButton.textContent = "View";
            viewButton.addEventListener("click", () => {
                sessionStorage.setItem("currentInvoice", JSON.stringify(invoice));
                window.location.href = "invoice-preview.html";
            });
            actions.appendChild(viewButton);

            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "action-btn";
            editButton.textContent = "Edit";
            editButton.addEventListener("click", () => {
                sessionStorage.setItem("editingInvoice", JSON.stringify(invoice));
                window.location.href = "create-invoice.html";
            });
            actions.appendChild(editButton);

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "action-btn action-danger";
            deleteButton.textContent = "Delete";
            deleteButton.addEventListener("click", () => {
                if (!confirm(`Delete invoice ${invoice.invoiceNumber || ""}? This cannot be undone.`)) return;
                const remaining = getInvoices().filter(inv => inv.id !== invoice.id);
                saveInvoices(remaining);
                if (invoice.id && typeof RskPhotoStorage !== "undefined") {
                    RskPhotoStorage.clearPhotos(invoice.id).catch(() => {});
                }
                renderInvoices();
            });
            actions.appendChild(deleteButton);

            actionCell.appendChild(actions);
            row.appendChild(actionCell);

            // Work Photos (right-side column after Actions)
            const photoCell = document.createElement("td");
            const photoButton = document.createElement("button");
            photoButton.type = "button";
            photoButton.className = "action-btn photo-btn";
            photoButton.dataset.invoiceId = invoice.id || "";
            photoButton.textContent = "Photos";
            photoButton.addEventListener("click", () => {
                if (typeof window.openPhotoModal === "function") window.openPhotoModal(invoice);
            });
            photoCell.appendChild(photoButton);
            row.appendChild(photoCell);

            historyBody.appendChild(row);

            if (invoice.id && typeof RskPhotoStorage !== "undefined") {
                RskPhotoStorage.getPhotos(invoice.id)
                    .then(photos => {
                        if (photoButton.isConnected) {
                            photoButton.textContent = photos.length > 0 ? "Photos (" + photos.length + ")" : "Photos";
                        }
                    })
                    .catch(() => {});
            }
        });
    }

    document.getElementById("invoiceCount").textContent =
        `Showing ${filteredInvoices.length} of ${invoices.length} invoices`;

    updateStatistics(invoices);
}

searchInput.addEventListener("input", renderInvoices);
statusFilter.addEventListener("change", renderInvoices);
dateFilter.addEventListener("change", renderInvoices);
clearFiltersBtn.addEventListener("click", () => {
    searchInput.value = "";
    statusFilter.value = "all";
    dateFilter.value = "";
    renderInvoices();
});

renderInvoices();
