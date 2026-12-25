// Invoice edit helper: prepares sessionStorage and navigates to the invoice form.
(function (global) {
  function startEdit(invoice) {
    if (!invoice || !invoice.id) return false;
    sessionStorage.setItem("editingInvoice", JSON.stringify(invoice));
    window.location.href = "create-invoice.html";
    return true;
  }

  function clearEdit() {
    sessionStorage.removeItem("editingInvoice");
  }

  global.RskInvoiceEdit = { startEdit, clearEdit };
})(window);
