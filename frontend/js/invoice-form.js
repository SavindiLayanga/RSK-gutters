const itemRows = document.getElementById("itemRows");
const addItemBtn = document.getElementById("addItemBtn");
const invoiceForm = document.getElementById("invoiceForm");
const livePreviewFrame = document.getElementById("livePreviewFrame");
const livePreviewViewport = document.getElementById("livePreviewViewport");

// DATE MANAGEMENT
function getTodayDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

// LOCAL STORAGE MANAGEMENT
function getSavedInvoices() {
    try {
        const invoices = JSON.parse(localStorage.getItem("invoices") || "[]");
        return Array.isArray(invoices) ? invoices : [];
    } catch (error) {
        console.error("Unable to load invoices:", error);
        return [];
    }
}

function saveInvoices(invoices) {
    localStorage.setItem("invoices", JSON.stringify(invoices));
}

// INVOICE NUMBER GENERATION
function generateInvoiceNumber() {
    const currentYear = new Date().getFullYear();
    const counterKey = `invoiceCounter_${currentYear}`;
    const savedInvoices = getSavedInvoices();

    const existingNumbers = savedInvoices
        .filter(invoice => invoice.invoiceNumber && invoice.invoiceNumber.startsWith(`RSK-${currentYear}-`))
        .map(invoice => Number(invoice.invoiceNumber.split("-").pop()))
        .filter(number => Number.isInteger(number));

    const highestNumber = Math.max(0, ...existingNumbers);
    const savedCounter = Number(localStorage.getItem(counterKey) || 0);
    const nextNumber = Math.max(highestNumber, savedCounter) + 1;

    localStorage.setItem(counterKey, String(nextNumber));
    return `RSK-${currentYear}-${String(nextNumber).padStart(4, "0")}`;
}

// EDIT MODE
function getEditingInvoice() {
    try {
        const raw = sessionStorage.getItem("editingInvoice");
        if (!raw) return null;
        const inv = JSON.parse(raw);
        if (!inv || !inv.id) return null;
        return inv;
    } catch (e) {
        return null;
    }
}

const editingInvoice = getEditingInvoice();
const isEditMode = !!editingInvoice;

function setupEditMode() {
    if (!isEditMode) {
        document.getElementById("invoiceDate").value = getTodayDate();
        return;
    }

    // Update header/button text
    const titleEl = document.querySelector(".topbar h2");
    const subtitleEl = document.querySelector(".topbar p");
    const submitBtn = document.querySelector(".submit-btn");
    const invoiceNumberInput = document.getElementById("invoiceNumber");

    if (titleEl) titleEl.textContent = "Edit Invoice";
    if (subtitleEl) subtitleEl.textContent = "Update the selected invoice details.";
    if (submitBtn) submitBtn.textContent = "Save & Open Full Preview \u2192";
    const resetBtn = document.getElementById("resetBtn");
    if (resetBtn) resetBtn.textContent = "Cancel Edit";
    if (invoiceNumberInput) invoiceNumberInput.value = editingInvoice.invoiceNumber || "DRAFT";

    document.getElementById("customerName").value = editingInvoice.customerName || "";
    document.getElementById("customerAddress").value = editingInvoice.address || "";
    document.getElementById("customerPhone").value = editingInvoice.phone || "";
    document.getElementById("invoiceDate").value = editingInvoice.date || getTodayDate();
    document.getElementById("discount").value = Number(editingInvoice.discount || 0);
    document.getElementById("advanced").value = Number(editingInvoice.advanced || 0);

    // Render items
    itemRows.innerHTML = "";
    const items = Array.isArray(editingInvoice.items) && editingInvoice.items.length > 0
        ? editingInvoice.items
        : [{ description: "", feet: "", price: "", total: 0 }];

    items.forEach((item) => {
        const row = document.createElement("tr");
        row.classList.add("item-row");
        row.innerHTML = `
            <td>
                <input type="text" class="item-description" placeholder="Enter item description" required>
            </td>
            <td>
                <input type="number" class="item-feet" min="0.01" step="0.01" placeholder="0" required>
            </td>
            <td>
                <input type="number" class="item-price" min="0" step="0.01" placeholder="0.00" required>
            </td>
            <td class="item-total">0.00</td>
            <td>
                <button type="button" class="remove-item">&times;</button>
            </td>
        `;
        row.querySelector(".item-description").value = item.description || "";
        row.querySelector(".item-feet").value = item.feet ?? "";
        row.querySelector(".item-price").value = item.price ?? "";
        itemRows.appendChild(row);
    });

    updateRemoveButtons();
    calculateInvoice();
    syncLivePreview();
}

// ADD NEW ITEM
addItemBtn.addEventListener("click", function () {
    const newRow = document.createElement("tr");
    newRow.classList.add("item-row");
    newRow.innerHTML = `
        <td>
            <input type="text" class="item-description" placeholder="Enter item description" required>
        </td>
        <td>
            <input type="number" class="item-feet" min="0.01" step="0.01" placeholder="0" required>
        </td>
        <td>
            <input type="number" class="item-price" min="0" step="0.01" placeholder="0.00" required>
        </td>
        <td class="item-total">0.00</td>
        <td>
            <button type="button" class="remove-item">&times;</button>
        </td>
    `;
    itemRows.appendChild(newRow);
    updateRemoveButtons();
    calculateInvoice();
    syncLivePreview();
});

// REMOVE ITEM
itemRows.addEventListener("click", function (event) {
    if (event.target.classList.contains("remove-item")) {
        const row = event.target.closest(".item-row");
        if (row && document.querySelectorAll(".item-row").length > 1) {
            row.remove();
            updateRemoveButtons();
            calculateInvoice();
            syncLivePreview();
        }
    }
});

// UPDATE REMOVE BUTTONS
function updateRemoveButtons() {
    const rows = document.querySelectorAll(".item-row");
    rows.forEach(row => {
        row.querySelector(".remove-item").disabled = rows.length === 1;
    });
}

// AUTOMATIC CALCULATIONS
invoiceForm.addEventListener("input", function () {
    calculateInvoice();
});

function collectFormData() {
    const customerName = document.getElementById("customerName").value.trim();
    const address = document.getElementById("customerAddress").value.trim();
    const phone = document.getElementById("customerPhone").value.trim();
    const date = document.getElementById("invoiceDate").value;

    if (!customerName || !address || !phone || !date) {
        alert("Please complete all customer details.");
        return null;
    }

    const discount = Number(document.getElementById("discount").value);
    const advanced = Number(document.getElementById("advanced").value);

    if (!Number.isFinite(discount) || !Number.isFinite(advanced) || discount < 0 || advanced < 0) {
        alert("Please enter valid payment details.");
        return null;
    }

    const rows = document.querySelectorAll(".item-row");
    const items = [];
    let grandTotal = 0;

    for (const row of rows) {
        const description = row.querySelector(".item-description").value.trim();
        const feet = Number(row.querySelector(".item-feet").value);
        const price = Number(row.querySelector(".item-price").value);

        if (!description || !Number.isFinite(feet) || !Number.isFinite(price) || feet <= 0 || price < 0) {
            alert("Please enter valid item details.");
            return null;
        }

        const total = Number((feet * price).toFixed(2));
        grandTotal += total;
        items.push({ description, feet, price, total });
    }

    grandTotal = Number(grandTotal.toFixed(2));

    if (discount + advanced > grandTotal) {
        alert("Discount and Advanced cannot exceed the total.");
        return null;
    }

    const subTotal = Number((grandTotal - discount - advanced).toFixed(2));

    return { customerName, address, phone, date, discount, advanced, items, grandTotal, subTotal };
}

// INVOICE SUBMISSION
invoiceForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const data = collectFormData();
    if (!data) return;

    const now = new Date();
    const savedInvoices = getSavedInvoices();

    let invoice;

    if (isEditMode) {
        const index = savedInvoices.findIndex(inv => inv.id === editingInvoice.id);
        if (index === -1) {
            alert("The invoice being edited could not be found. It may have been removed.");
            return;
        }

        const existing = savedInvoices[index];
        const history = Array.isArray(existing.history) ? existing.history.slice() : [];
        const nextVersion = history.length + 1;
        history.push({
            version: nextVersion,
            action: "EDITED",
            status: "EDITED",
            date: now.toISOString()
        });

        invoice = {
            ...existing,
            customerName: data.customerName,
            address: data.address,
            phone: data.phone,
            date: data.date,
            items: data.items,
            grandTotal: data.grandTotal,
            discount: data.discount,
            advanced: data.advanced,
            subTotal: data.subTotal,
            status: "EDITED",
            updatedAt: now.toISOString(),
            history: history
        };

        savedInvoices[index] = invoice;
    } else {
        invoice = {
            id: crypto.randomUUID(),
            invoiceNumber: generateInvoiceNumber(),
            customerName: data.customerName,
            address: data.address,
            phone: data.phone,
            date: data.date,
            items: data.items,
            grandTotal: data.grandTotal,
            discount: data.discount,
            advanced: data.advanced,
            subTotal: data.subTotal,
            status: "ORIGINAL",
            createdAt: now.toISOString(),
            updatedAt: null,
            history: [
                {
                    version: 1,
                    action: "CREATED",
                    status: "ORIGINAL",
                    date: now.toISOString()
                }
            ]
        };

        savedInvoices.push(invoice);
    }

    try {
        saveInvoices(savedInvoices);
        sessionStorage.setItem("currentInvoice", JSON.stringify(invoice));
        sessionStorage.removeItem("editingInvoice");
        window.location.href = "invoice-preview.html";
    } catch (error) {
        console.error("Invoice saving failed:", error);
        alert("Unable to save invoice. Please check browser storage.");
    }
});

// RESET FORM
document.getElementById("resetBtn").addEventListener("click", function () {
    // If editing, cancel edit and go back to history
    if (isEditMode) {
        sessionStorage.removeItem("editingInvoice");
        window.location.href = "invoice-history.html";
        return;
    }

    setTimeout(function () {
        itemRows.innerHTML = `
            <tr class="item-row">
                <td>
                    <input type="text" class="item-description" placeholder="Enter item description" required>
                </td>
                <td>
                    <input type="number" class="item-feet" min="0.01" step="0.01" placeholder="0" required>
                </td>
                <td>
                    <input type="number" class="item-price" min="0" step="0.01" placeholder="0.00" required>
                </td>
                <td class="item-total">0.00</td>
                <td>
                    <button type="button" class="remove-item" disabled>&times;</button>
                </td>
            </tr>
        `;
        document.getElementById("invoiceDate").value = getTodayDate();
        calculateInvoice();
        syncLivePreview();
    }, 0);
});

// LIVE INVOICE PREVIEW (same page, updates while filling the form)
function getPreviewSettings() {
    try {
        return JSON.parse(localStorage.getItem("rskSettings") || "{}");
    } catch (e) {
        return {};
    }
}

function getTodayOrBlank() {
    return document.getElementById("invoiceDate").value || getTodayDate();
}

function collectLiveData() {
    const rows = document.querySelectorAll(".item-row");
    const items = [];
    let grandTotal = 0;

    rows.forEach((row) => {
        const description = row.querySelector(".item-description").value.trim();
        const feetRaw = row.querySelector(".item-feet").value;
        const priceRaw = row.querySelector(".item-price").value;
        const feet = Number(feetRaw);
        const price = Number(priceRaw);
        const total = Number.isFinite(feet) && Number.isFinite(price) ? Number((feet * price).toFixed(2)) : 0;
        grandTotal += total;
        items.push({
            description: description,
            feet: feetRaw === "" ? "-" : feet,
            price: price,
            total: total
        });
    });

    const discount = Number(document.getElementById("discount").value) || 0;
    const advanced = Number(document.getElementById("advanced").value) || 0;
    grandTotal = Number(grandTotal.toFixed(2));
    const subTotal = Number((grandTotal - discount - advanced).toFixed(2));

    return {
        invoiceNumber: document.getElementById("invoiceNumber").value || "DRAFT",
        date: getTodayOrBlank(),
        customerName: document.getElementById("customerName").value.trim(),
        address: document.getElementById("customerAddress").value.trim(),
        phone: document.getElementById("customerPhone").value.trim(),
        items: items,
        grandTotal: grandTotal,
        discount: discount,
        advanced: advanced,
        subTotal: subTotal,
        status: isEditMode ? "EDITED" : "ORIGINAL"
    };
}

function scaleLivePreview() {
    if (!livePreviewFrame || !livePreviewViewport) return;
    const width = livePreviewViewport.clientWidth;
    if (!width) return;
    const a4WidthPx = (210 / 25.4) * 96; // 210mm in CSS pixels
    const scale = width / a4WidthPx;
    livePreviewFrame.style.transform = "scale(" + scale + ")";
}

function syncLivePreview() {
    if (!livePreviewFrame || !livePreviewFrame.contentWindow) return;
    scaleLivePreview();
    livePreviewFrame.contentWindow.postMessage({
        type: "RSK_PREVIEW_DATA",
        invoice: collectLiveData(),
        settings: getPreviewSettings()
    }, "*");
}

if (livePreviewFrame) {
    livePreviewFrame.addEventListener("load", syncLivePreview);
    window.addEventListener("resize", scaleLivePreview);
    window.addEventListener("message", function (event) {
        if (event.data && event.data.type === "RSK_PREVIEW_READY") {
            syncLivePreview();
        }
    });
}

invoiceForm.addEventListener("input", syncLivePreview);
invoiceForm.addEventListener("change", syncLivePreview);

const livePdfBtn = document.getElementById("liveDownloadPdfBtn");
if (livePdfBtn) {
    livePdfBtn.addEventListener("click", function () {
        if (typeof downloadInvoicePdf === "function") {
            downloadInvoicePdf(collectLiveData());
        }
    });
}

const livePrintBtn = document.getElementById("livePrintBtn");
if (livePrintBtn) {
    livePrintBtn.addEventListener("click", function () {
        if (livePreviewFrame && livePreviewFrame.contentWindow) {
            syncLivePreview();
            livePreviewFrame.contentWindow.focus();
            setTimeout(function () {
                livePreviewFrame.contentWindow.print();
            }, 80);
        }
    });
}

// Initial setup
setupEditMode();
updateRemoveButtons();
calculateInvoice();
syncLivePreview();
