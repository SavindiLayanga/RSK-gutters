(function () {
  function getInvoices() {
    try {
      const raw = localStorage.getItem("invoices");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.error("Failed to read invoices", e);
      return [];
    }
  }

  function formatMoney(amount) {
    return "Rs. " + Number(amount || 0).toLocaleString("en-LK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatDate(date) {
    if (!date) return "-";
    const d = new Date(date + "T00:00:00");
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-GB");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCustomerKey(inv) {
    const phone = String(inv.phone || "").trim().toLowerCase();
    const name = String(inv.customerName || "").trim().toLowerCase();
    return phone || name || null;
  }

  function computeStats(invoices) {
    const totalInvoices = invoices.length;
    const totalRevenue = invoices.reduce((sum, inv) => sum + Number(inv.grandTotal || 0), 0);
    const editedInvoices = invoices.filter((inv) => inv.status === "EDITED").length;
    const customerKeys = new Set();
    invoices.forEach((inv) => {
      const key = getCustomerKey(inv);
      if (key) customerKeys.add(key);
    });
    return {
      totalInvoices,
      totalRevenue,
      totalCustomers: customerKeys.size,
      editedInvoices
    };
  }

  function renderStats(stats) {
    const set = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };
    set("statTotalInvoices", String(stats.totalInvoices));
    set("statTotalRevenue", formatMoney(stats.totalRevenue));
    set("statTotalCustomers", String(stats.totalCustomers));
    set("statEditedInvoices", String(stats.editedInvoices));
  }

  function renderRecent(invoices) {
    const tbody = document.getElementById("recentInvoices");
    if (!tbody) return;

    const sorted = invoices.slice().sort((a, b) => {
      const da = new Date(a.createdAt || a.date || 0).getTime();
      const db = new Date(b.createdAt || b.date || 0).getTime();
      return db - da;
    });
    const recent = sorted.slice(0, 5);

    if (recent.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-message">No invoices found. Create your first invoice.</td></tr>';
      return;
    }

    tbody.innerHTML = recent.map((inv) => {
      const status = inv.status === "EDITED" ? "EDITED" : "ORIGINAL";
      const statusClass = status === "EDITED" ? "edited" : "original";
      const invoiceNumber = escapeHtml(inv.invoiceNumber || "-");
      const customer = escapeHtml(inv.customerName || "-");
      const date = escapeHtml(formatDate(inv.date));
      const amount = escapeHtml(formatMoney(inv.grandTotal));
      const id = escapeHtml(inv.id || "");
      return `
        <tr>
          <td>${invoiceNumber}</td>
          <td>${customer}</td>
          <td>${date}</td>
          <td>${amount}</td>
          <td><span class="recent-status ${statusClass}">${status}</span></td>
          <td><a href="#" class="recent-action" data-invoice-id="${id}">View</a></td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-invoice-id]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const id = link.getAttribute("data-invoice-id");
        const inv = invoices.find((x) => String(x.id) === String(id));
        if (!inv) return;
        sessionStorage.setItem("currentInvoice", JSON.stringify(inv));
        window.location.href = "pages/invoice-preview.html";
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const invoices = getInvoices();
    renderStats(computeStats(invoices));
    renderRecent(invoices);
  });
})();
