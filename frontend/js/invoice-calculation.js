
// Invoice Calculation

function calculateInvoice() {

    const rows = document.querySelectorAll(".item-row");

    let grandTotal = 0;

    rows.forEach(row => {

        const feet = parseFloat(
            row.querySelector(".item-feet").value
        ) || 0;

        const price = parseFloat(
            row.querySelector(".item-price").value
        ) || 0;

        const total = feet * price;

        row.querySelector(".item-total").textContent =
            formatCurrency(total);

        grandTotal += total;

    });

    const discount = parseFloat(
        document.getElementById("discount").value
    ) || 0;

    const advanced = parseFloat(
        document.getElementById("advanced").value
    ) || 0;

    const subTotal = grandTotal - discount - advanced;

    document.getElementById("grandTotal").textContent =
        formatCurrency(grandTotal);

    document.getElementById("discountDisplay").textContent =
        formatCurrency(discount);

    document.getElementById("advancedDisplay").textContent =
        formatCurrency(advanced);

    document.getElementById("subTotal").textContent =
        formatCurrency(subTotal);

}

function formatCurrency(amount) {

    return "Rs. " + amount.toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });

}
