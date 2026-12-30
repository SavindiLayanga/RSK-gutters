const itemRows = document.getElementById("itemRows");
const addItemBtn = document.getElementById("addItemBtn");
const invoiceForm = document.getElementById("invoiceForm");
const livePreviewFrame = document.getElementById("livePreviewFrame");
const livePreviewViewport = document.getElementById("livePreviewViewport");
const steelTypeSelect = document.getElementById("steelType");

const CUSTOM_ITEM_VALUE = "__CUSTOM__";

function buildItemOptions() {
    if (!window.RskItemCatalog) return '<option value="">-- Select Item --</option>';
    const esc = RskItemCatalog.escapeHtml;
    const options = ['<option value="">-- Select Item --</option>'];
    RskItemCatalog.ITEMS.forEach((item) => {
        RskItemCatalog.COLORS.forEach((color) => {
            const value = esc(RskItemCatalog.makeOptionValue(item.name, color.name));
            const label = esc(item.name) + " - " + esc(color.name);
            options.push('<option value="' + value + '">' + label + "</option>");
        });
    });
    options.push('<option value="' + CUSTOM_ITEM_VALUE + '">Other / Custom item...</option>');
    return options.join("");
}

function buildColorCircles(activeColor, clickable) {
    if (!window.RskItemCatalog) return "";
    const esc = RskItemCatalog.escapeHtml;
    return RskItemCatalog.COLORS.map((color) => {
        const selected = color.name === activeColor ? " selected" : "";
        const tag = clickable ? "button" : "i";
        const type = clickable ? ' type="button"' : "";
        return '<' + tag + type + ' class="color-circle' + selected + '"' +
            ' data-color="' + esc(color.name) + '"' +
            ' style="background:' + esc(color.hex) + '"' +
            ' title="' + esc(color.name) + '"' +
            ' aria-label="' + esc(color.name) + '"></' + tag + ">";
    }).join("");
}

function buildPickerMenu() {
    if (!window.RskItemCatalog) return "";
    const esc = RskItemCatalog.escapeHtml;
    const rows = RskItemCatalog.ITEMS.map((item) => {
        return '<div class="item-picker-option" data-item-name="' + esc(item.name) + '">' +
            '<span class="item-picker-name">' + esc(item.name) + "</span>" +
            '<span class="item-picker-circles">' + buildColorCircles("", true) + "</span>" +
            "</div>";
    });
    rows.push('<button type="button" class="item-picker-option item-picker-custom-option">' +
        "Other / Custom item..." + "</button>");
    return '<div class="item-picker-menu" role="listbox" hidden>' + rows.join("") + "</div>";
}

function initPicker(row) {
    const picker = row.querySelector(".item-picker");
    if (!picker) return;
    picker.innerHTML =
        '<button type="button" class="item-picker-trigger" aria-haspopup="listbox" aria-expanded="false">' +
            '<span class="item-picker-label">-- Select Item --</span>' +
            '<span class="item-picker-trigger-circles">' + buildColorCircles("", false) + "</span>" +
            '<span class="item-picker-caret">&#9662;</span>' +
        "</button>" + buildPickerMenu();

    const customSwatches = row.querySelector(".item-custom-swatches");
    if (customSwatches) customSwatches.innerHTML = buildColorCircles("", true);
}

function renderPickerTrigger(row) {
    const picker = row.querySelector(".item-picker");
    if (!picker) return;
    const item = getRowItem(row);
    const label = picker.querySelector(".item-picker-label");
    label.textContent = item.description || "-- Select Item --";
    picker.querySelectorAll(".item-picker-trigger-circles .color-circle").forEach((circle) => {
        circle.classList.toggle("selected", !!item.color && circle.dataset.color === item.color);
        circle.classList.toggle("dim", !!item.color && circle.dataset.color !== item.color);
    });

    const customSwatches = row.querySelector(".item-custom-swatches");
    if (customSwatches) {
        customSwatches.querySelectorAll(".color-circle").forEach((circle) => {
            circle.classList.toggle("selected", circle.dataset.color === item.color);
        });
    }
}

function closeAllPickers() {
    document.querySelectorAll(".item-picker-menu").forEach((menu) => { menu.hidden = true; });
    document.querySelectorAll(".item-picker-trigger").forEach((trigger) => {
        trigger.setAttribute("aria-expanded", "false");
    });
}

function createItemRow() {
    const row = document.createElement("tr");
    row.classList.add("item-row");
    row.innerHTML = `
        <td data-label="Item Description">
            <div class="item-picker"></div>
            <select class="item-description" required hidden>${buildItemOptions()}</select>
            <input type="text" class="item-custom-text" placeholder="Enter custom item description" hidden>
            <input type="hidden" class="item-custom-color" value="">
            <div class="item-custom-swatches" hidden></div>
        </td>
        <td data-label="Feet">
            <input type="number" class="item-feet" min="0.01" step="0.01" placeholder="0" required>
        </td>
        <td data-label="Price (Rs.)">
            <input type="number" class="item-price" min="0" step="0.01" placeholder="0.00" required>
        </td>
        <td class="item-total" data-label="Total (Rs.)">0.00</td>
        <td data-label="Remove">
            <button type="button" class="remove-item">&times;</button>
        </td>
    `;
    initPicker(row);
    return row;
}

function populateItemRow(row, item) {
    const select = row.querySelector(".item-description");
    const customInput = row.querySelector(".item-custom-text");
    const customColor = row.querySelector(".item-custom-color");
    const customSwatches = row.querySelector(".item-custom-swatches");
    select.innerHTML = buildItemOptions();
    if (!row.querySelector(".item-picker-trigger")) initPicker(row);

    const description = item.description || "";
    const color = item.color || "";
    const known = window.RskItemCatalog ? RskItemCatalog.findItem(description) : null;
    const validColor = window.RskItemCatalog && RskItemCatalog.findColor(color);

    if (known) {
        const chosenColor = validColor ? color : RskItemCatalog.COLORS[0].name;
        select.value = RskItemCatalog.makeOptionValue(known.name, chosenColor);
        customInput.value = "";
        customInput.hidden = true;
        customColor.value = "";
        if (customSwatches) customSwatches.hidden = true;
        row.dataset.priceManual = item.priceManual ? "true" : "false";
    } else {
        select.value = CUSTOM_ITEM_VALUE;
        customInput.value = description;
        customInput.hidden = false;
        customColor.value = validColor ? color : "";
        if (customSwatches) customSwatches.hidden = false;
        row.dataset.priceManual = "true";
    }

    renderPickerTrigger(row);
    row.querySelector(".item-feet").value = item.feet ?? "";
    row.querySelector(".item-price").value = item.price ?? "";
}

// Returns { description, color }; color is metadata only (never printed on the invoice).
function getRowItem(row) {
    const select = row.querySelector(".item-description");
    if (select.value === CUSTOM_ITEM_VALUE) {
        return {
            description: row.querySelector(".item-custom-text").value.trim(),
            color: row.querySelector(".item-custom-color").value || ""
        };
    }
    const parsed = window.RskItemCatalog
        ? RskItemCatalog.parseOptionValue(select.value)
        : { name: select.value, color: "" };
    return { description: parsed.name, color: parsed.color };
}

function getRowDescription(row) {
    return getRowItem(row).description;
}

function applyCatalogPrice(row, isUserSelection) {
    const select = row.querySelector(".item-description");
    const customInput = row.querySelector(".item-custom-text");
    const customColor = row.querySelector(".item-custom-color");
    const customSwatches = row.querySelector(".item-custom-swatches");
    const priceInput = row.querySelector(".item-price");
    const steel = steelTypeSelect ? steelTypeSelect.value : "union";

    if (select.value === CUSTOM_ITEM_VALUE) {
        customInput.hidden = false;
        if (customSwatches) customSwatches.hidden = false;
        row.dataset.priceManual = "true";
        if (isUserSelection) {
            priceInput.value = "";
            customInput.focus();
        }
        renderPickerTrigger(row);
        return;
    }

    customInput.hidden = true;
    customInput.value = "";
    customColor.value = "";
    if (customSwatches) customSwatches.hidden = true;

    if (!select.value) {
        row.dataset.priceManual = "true";
        if (isUserSelection) priceInput.value = "";
        renderPickerTrigger(row);
        return;
    }

    const itemName = window.RskItemCatalog
        ? RskItemCatalog.parseOptionValue(select.value).name
        : select.value;
    const rate = window.RskItemCatalog ? RskItemCatalog.getPrice(itemName, steel) : null;
    if (typeof rate === "number") {
        priceInput.value = rate;
        row.dataset.priceManual = "false";
    } else {
        row.dataset.priceManual = "true";
        if (isUserSelection) {
            priceInput.value = "";
            priceInput.placeholder = "Enter rate";
        }
    }
    renderPickerTrigger(row);
}

function refreshCatalogPrices() {
    document.querySelectorAll(".item-row").forEach((row) => {
        const value = row.querySelector(".item-description").value;
        if (value && value !== CUSTOM_ITEM_VALUE && row.dataset.priceManual !== "true") {
            applyCatalogPrice(row, false);
        }
    });
}

function setupSteelType() {
    if (!steelTypeSelect || !window.RskItemCatalog) return;
    steelTypeSelect.innerHTML = RskItemCatalog.STEEL_TYPES
        .map((type) => '<option value="' + type.id + '">' + type.label + '</option>')
        .join("");
    const saved = editingInvoice && editingInvoice.materialType;
    const valid = RskItemCatalog.STEEL_TYPES.some((t) => t.id === saved);
    steelTypeSelect.value = valid ? saved : "union";
}

if (steelTypeSelect) {
    steelTypeSelect.addEventListener("change", function () {
        refreshCatalogPrices();
        calculateInvoice();
        syncLivePreview();
    });
}

itemRows.addEventListener("click", function (event) {
    const trigger = event.target.closest(".item-picker-trigger");
    if (trigger) {
        const menu = trigger.parentElement.querySelector(".item-picker-menu");
        const shouldOpen = menu.hidden;
        closeAllPickers();
        if (shouldOpen) {
            const rect = trigger.getBoundingClientRect();
            menu.style.position = "fixed";
            menu.style.top = (rect.bottom + 4) + "px";
            menu.style.left = rect.left + "px";
            menu.style.width = Math.max(rect.width, 300) + "px";
            menu.hidden = false;
        }
        trigger.setAttribute("aria-expanded", String(shouldOpen));
        return;
    }

    const menuSwatch = event.target.closest(".item-picker-menu .color-circle");
    if (menuSwatch && window.RskItemCatalog) {
        const row = menuSwatch.closest(".item-row");
        const option = menuSwatch.closest(".item-picker-option");
        const select = row.querySelector(".item-description");
        select.value = RskItemCatalog.makeOptionValue(option.dataset.itemName, menuSwatch.dataset.color);
        select.dispatchEvent(new Event("change", { bubbles: true }));
        closeAllPickers();
        return;
    }

    const customOption = event.target.closest(".item-picker-custom-option");
    if (customOption) {
        const row = customOption.closest(".item-row");
        const select = row.querySelector(".item-description");
        select.value = CUSTOM_ITEM_VALUE;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        closeAllPickers();
        return;
    }

    const customSwatch = event.target.closest(".item-custom-swatches .color-circle");
    if (customSwatch) {
        const row = customSwatch.closest(".item-row");
        row.querySelector(".item-custom-color").value = customSwatch.dataset.color;
        renderPickerTrigger(row);
        return;
    }
});

document.addEventListener("click", function (event) {
    if (!event.target.closest(".item-picker")) closeAllPickers();
});

document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeAllPickers();
});

window.addEventListener("resize", closeAllPickers);
window.addEventListener("scroll", closeAllPickers, true);

itemRows.addEventListener("change", function (event) {
    if (event.target.classList.contains("item-description")) {
        const row = event.target.closest(".item-row");
        if (row) {
            applyCatalogPrice(row, true);
            calculateInvoice();
            syncLivePreview();
        }
    }
});

itemRows.addEventListener("input", function (event) {
    if (event.target.classList.contains("item-price")) {
        const row = event.target.closest(".item-row");
        if (row) row.dataset.priceManual = "true";
    }
});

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
        const row = createItemRow();
        populateItemRow(row, {
            description: item.description || "",
            feet: item.feet ?? "",
            price: item.price ?? "",
            priceManual: !editingInvoice.materialType
        });
        itemRows.appendChild(row);
    });

    updateRemoveButtons();
    calculateInvoice();
    syncLivePreview();
}

// ADD NEW ITEM
addItemBtn.addEventListener("click", function () {
    const newRow = createItemRow();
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
        const rowItem = getRowItem(row);
        const description = rowItem.description;
        const feet = Number(row.querySelector(".item-feet").value);
        const price = Number(row.querySelector(".item-price").value);

        if (!description || !Number.isFinite(feet) || !Number.isFinite(price) || feet <= 0 || price < 0) {
            alert("Please enter valid item details.");
            return null;
        }

        const total = Number((feet * price).toFixed(2));
        grandTotal += total;
        items.push({ description, color: rowItem.color, feet, price, total });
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
            materialType: steelTypeSelect ? steelTypeSelect.value : "union",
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
            materialType: steelTypeSelect ? steelTypeSelect.value : "union",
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
        itemRows.replaceChildren(createItemRow());
        if (steelTypeSelect) steelTypeSelect.value = "union";
        document.getElementById("invoiceDate").value = getTodayDate();
        updateRemoveButtons();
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
        const description = getRowDescription(row);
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
setupSteelType();
const firstRow = itemRows.querySelector(".item-row");
if (firstRow) populateItemRow(firstRow, {});
setupEditMode();
updateRemoveButtons();
calculateInvoice();
syncLivePreview();
