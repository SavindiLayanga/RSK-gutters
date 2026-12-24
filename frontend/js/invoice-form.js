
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

    const total = Array.from(
        document.querySelectorAll(".item-row")
    ).reduce((sum, row) => {

        const feet = Number(row.querySelector(".item-feet").value);
        const price = Number(row.querySelector(".item-price").value);

        return sum + (feet * price);

    }, 0);

    if (discount < 0 || advanced < 0) {
        alert("Discount and Advanced cannot be negative.");
        return;
    }

    if (discount + advanced > total) {
        alert("Discount and Advanced cannot exceed the total.");
        return;
    }

    alert("Invoice form completed successfully! Preview functionality will be connected in the next phase.");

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
