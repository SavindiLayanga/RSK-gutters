
// Invoice Form Management

const itemRows = document.getElementById("itemRows");

const addItemBtn = document.getElementById("addItemBtn");

const invoiceForm = document.getElementById("invoiceForm");

// Set Today's Date
document.getElementById("invoiceDate").value =
    new Date().toLocaleDateString("en-CA");

// Add New Item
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
                min="0"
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

});

// Remove Item
itemRows.addEventListener("click", function (event) {

    if (event.target.classList.contains("remove-item")) {

        event.target.closest(".item-row").remove();

        updateRemoveButtons();

        calculateInvoice();

    }

});

// Update Remove Buttons
function updateRemoveButtons() {

    const rows = document.querySelectorAll(".item-row");

    rows.forEach(row => {

        row.querySelector(".remove-item").disabled =
            rows.length === 1;

    });

}

// Automatic Calculation
invoiceForm.addEventListener("input", function (event) {

    if (
        event.target.classList.contains("item-feet") ||
        event.target.classList.contains("item-price") ||
        event.target.id === "discount" ||
        event.target.id === "advanced"
    ) {

        calculateInvoice();

    }

});

 // Validate and Preview
invoiceForm.addEventListener("submit", function (event) {

    event.preventDefault();

    const discount = Number(
        document.getElementById("discount").value
    ) || 0;

    const advanced = Number(
        document.getElementById("advanced").value
    ) || 0;

    const rows = document.querySelectorAll(".item-row");

    let grandTotal = 0;

    const items = [];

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

        if (!description || !Number.isFinite(feet) ||
            !Number.isFinite(price) || feet <= 0 || price < 0) {
            alert("Please enter valid item details.");
            return;
        }

        const total = feet * price;

        grandTotal += total;

        items.push({
            description,
            feet,
            price,
            total
        });

    }

    if (discount < 0 || advanced < 0) {
        alert("Discount and Advanced cannot be negative.");
        return;
    }

    if (discount + advanced > grandTotal) {
        alert("Discount and Advanced cannot exceed the total.");
        return;
    }

    const invoice = {
        customerName: document.getElementById(
            "customerName"
        ).value.trim(),

        address: document.getElementById(
            "customerAddress"
        ).value.trim(),

        phone: document.getElementById(
            "customerPhone"
        ).value.trim(),

        date: document.getElementById(
            "invoiceDate"
        ).value,

        items: items,

        grandTotal: grandTotal,

        discount: discount,

        advanced: advanced,

        subTotal: grandTotal - discount - advanced
    };

    sessionStorage.setItem(
        "currentInvoice",
        JSON.stringify(invoice)
    );

    window.location.href = "invoice-preview.html";

});

// Clear Form
document.getElementById("resetBtn").addEventListener("click", function () {

    setTimeout(function () {

        itemRows.innerHTML = `
            <tr class="item-row">
                <td>
                    <input type="text" class="item-description"
                        placeholder="Enter item description" required>
                </td>
                <td>
                    <input type="number" class="item-feet"
                        min="0" step="0.01" placeholder="0" required>
                </td>
                <td>
                    <input type="number" class="item-price"
                        min="0" step="0.01" placeholder="0.00" required>
                </td>
                <td class="item-total">0.00</td>
                <td>
                    <button type="button" class="remove-item" disabled>
                        ×
                    </button>
                </td>
            </tr>
        `;

        calculateInvoice();

    }, 0);

});

// Initial Calculation
calculateInvoice();
