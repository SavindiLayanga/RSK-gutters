
function formatAmount(amount) {
    return Number(amount).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function setText(id, value) {
    document.getElementById(id).textContent = value;
}

function loadInvoicePreview() {

    const invoiceData = sessionStorage.getItem("currentInvoice");

    if (!invoiceData) {
        alert("No invoice data found. Please create an invoice first.");
        window.location.href = "create-invoice.html";
        return;
    }

    const invoice = JSON.parse(invoiceData);

    setText("previewCustomerName", invoice.customerName);
    setText("previewAddress", invoice.address);
    setText("previewPhone", invoice.phone);
    setText("previewDate", invoice.date);

    const itemContainer = document.getElementById("previewItems");

    itemContainer.innerHTML = "";

    invoice.items.forEach(item => {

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

}

loadInvoicePreview();
