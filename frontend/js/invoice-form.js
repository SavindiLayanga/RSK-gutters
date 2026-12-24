const itemRows = document.getElementById("itemRows");
const addItemBtn = document.getElementById("addItemBtn");
const invoiceForm = document.getElementById("invoiceForm");

// DATE MANAGEMENT
function getTodayDate() {

    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;

}

// Set Today's Date

document.getElementById("invoiceDate").value = getTodayDate();

// LOCAL STORAGE MANAGEMENt
function getSavedInvoices() {

    try {

        const invoices = JSON.parse(
            localStorage.getItem("invoices") || "[]"
        );

        return Array.isArray(invoices) ? invoices : [];

    } catch (error) {

        console.error("Unable to load invoices:", error);

        return [];

    }

}

// INVOICE NUMBER GENERATION
function generateInvoiceNumber() {

    const currentYear = new Date().getFullYear();

    const counterKey = `invoiceCounter_${currentYear}`;

    const savedInvoices = getSavedInvoices();

    // Find existing invoice numbers for current year

    const existingNumbers = savedInvoices
        .filter(invoice =>
            invoice.invoiceNumber?.startsWith(`RSK-${currentYear}-`)
        )
        .map(invoice =>
            Number(invoice.invoiceNumber.split("-").pop())
        )
        .filter(number => Number.isInteger(number));

    const highestNumber = Math.max(0, ...existingNumbers);

    const savedCounter = Number(
        localStorage.getItem(counterKey) || 0
    );

    const nextNumber = Math.max(
        highestNumber,
        savedCounter
    ) + 1;

    localStorage.setItem(counterKey, nextNumber);

    return `RSK-${currentYear}-${String(nextNumber).padStart(4, "0")}`;

}

// ADD NEW ITEM
addItemBtn.addEventListener("click", function () {

    const newRow = document.createElement("tr");

    newRow.classList.add("item-row");

    newRow.innerHTML = `
        <td>
            <input
                type="text"
                class="item-description"
                placeholder="Enter item description"
                required
            >
        </td>

        <td>
            <input
                type="number"
                class="item-feet"
                min="0.01"
                step="0.01"
                placeholder="0"
                required
            >
        </td>

        <td>
            <input
                type="number"
                class="item-price"
                min="0"
                step="0.01"
                placeholder="0.00"
                required
            >
        </td>

        <td class="item-total">0.00</td>

        <td>
            <button type="button" class="remove-item">
                ×
            </button>
        </td>
    `;

    itemRows.appendChild(newRow);

    updateRemoveButtons();

    calculateInvoice();

});

// REMOVE ITEM
itemRows.addEventListener("click", function (event) {

    if (event.target.classList.contains("remove-item")) {

        const row = event.target.closest(".item-row");

        if (row && document.querySelectorAll(".item-row").length > 1) {

            row.remove();

            updateRemoveButtons();

            calculateInvoice();

        }

    }

});

// UPDATE REMOVE BUTTONS
function updateRemoveButtons() {

    const rows = document.querySelectorAll(".item-row");

    rows.forEach(row => {

        row.querySelector(".remove-item").disabled =
            rows.length === 1;

    });

}

// AUTOMATIC CALCULATIONS
invoiceForm.addEventListener("input", function () {

    calculateInvoice();

});

// INVOICE SUBMISSION
invoiceForm.addEventListener("submit", function (event) {

    event.preventDefault();

    // Customer Details

    const customerName = document.getElementById(
        "customerName"
    ).value.trim();

    const address = document.getElementById(
        "customerAddress"
    ).value.trim();

    const phone = document.getElementById(
        "customerPhone"
    ).value.trim();

    const date = document.getElementById(
        "invoiceDate"
    ).value;


    // Validate Customer Details

    if (!customerName || !address || !phone || !date) {

        alert("Please complete all customer details.");

        return;

    }


    // Payment Details

    const discount = Number(
        document.getElementById("discount").value
    );

    const advanced = Number(
        document.getElementById("advanced").value
    );


    if (
        !Number.isFinite(discount) ||
        !Number.isFinite(advanced) ||
        discount < 0 ||
        advanced < 0
    ) {

        alert("Please enter valid payment details.");

        return;

    }


    // Collect Invoice Items

    const rows = document.querySelectorAll(".item-row");

    const items = [];

    let grandTotal = 0;


    for (const row of rows) {

        const description = row.querySelector(
            ".item-description"
        ).value.trim();

        const feet = Number(
            row.querySelector(".item-feet").value
        );

        const price = Number(
            row.querySelector(".item-price").value
        );


        if (
            !description ||
            !Number.isFinite(feet) ||
            !Number.isFinite(price) ||
            feet <= 0 ||
            price < 0
        ) {

            alert("Please enter valid item details.");

            return;

        }


        const total = Number((feet * price).toFixed(2));

        grandTotal += total;


        items.push({

            description: description,

            feet: feet,

            price: price,

            total: total

        });

    }


    grandTotal = Number(grandTotal.toFixed(2));


    // Validate Payment Amounts

    if (discount + advanced > grandTotal) {

        alert("Discount and Advanced cannot exceed the total.");

        return;

    }


    // Calculate Sub Total

    const subTotal = Number(
        (grandTotal - discount - advanced).toFixed(2)
    );

    // CREATE INVOICE OBJECT
    const now = new Date();

    const invoice = {

        id: crypto.randomUUID(),

        invoiceNumber: generateInvoiceNumber(),

        customerName: customerName,

        address: address,

        phone: phone,

        date: date,

        items: items,

        grandTotal: grandTotal,

        discount: discount,

        advanced: advanced,

        subTotal: subTotal,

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

    // SAVE INVOICE TO LOCAL STORAGE
    try {

        const savedInvoices = getSavedInvoices();

        savedInvoices.push(invoice);

        localStorage.setItem(
            "invoices",
            JSON.stringify(savedInvoices)
        );

        // Save Current Invoice for Preview

        sessionStorage.setItem(
            "currentInvoice",
            JSON.stringify(invoice)
        );

        // Navigate to Preview

        window.location.href = "invoice-preview.html";

    } catch (error) {

        console.error("Invoice saving failed:", error);

        alert("Unable to save invoice. Please check browser storage.");

    }

});

// create form
document.getElementById("resetBtn").addEventListener("click", function () {

    setTimeout(function () {

        // Reset Item Rows

        itemRows.innerHTML = `
            <tr class="item-row">

                <td>
                    <input
                        type="text"
                        class="item-description"
                        placeholder="Enter item description"
                        required
                    >
                </td>

                <td>
                    <input
                        type="number"
                        class="item-feet"
                        min="0.01"
                        step="0.01"
                        placeholder="0"
                        required
                    >
                </td>

                <td>
                    <input
                        type="number"
                        class="item-price"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        required
                    >
                </td>

                <td class="item-total">0.00</td>

                <td>
                    <button
                        type="button"
                        class="remove-item"
                        disabled
                    >
                        ×
                    </button>
                </td>

            </tr>
        `;


        // Reset Date

        document.getElementById("invoiceDate").value =
            getTodayDate();


        // Reset Calculations

        calculateInvoice();

    }, 0);

});


updateRemoveButtons();

calculateInvoice();
