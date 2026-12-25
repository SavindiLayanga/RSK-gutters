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

  function normalizePhone(phone) {
    return String(phone || "").replace(/\D/g, "");
  }

  function customerKey(inv) {
    const phone = normalizePhone(inv.phone);
    if (phone) return "p:" + phone;
    const name = String(inv.customerName || "").trim().toLowerCase();
    if (name) return "n:" + name;
    return null;
  }

  function makeCustomerId(key) {
    let hash = 0;
    const s = String(key);
    for (let i = 0; i < s.length; i++) {
      hash = ((hash << 5) - hash) + s.charCodeAt(i);
      hash |= 0;
    }
    const n = Math.abs(hash) % 100000;
    return "CUS-" + String(n).padStart(5, "0");
  }

  function buildCustomer(key, invoices) {
    const invs = invoices.filter((inv) => customerKey(inv) === key);
    if (invs.length === 0) return null;

    const sorted = invs.slice().sort((a, b) => {
      const da = new Date(a.createdAt || a.date || 0).getTime();
      const db = new Date(b.createdAt || b.date || 0).getTime();
      return db - da;
    });

    const latest = sorted[0];
    let firstDate = null;
    let lastDate = null;
    let totalPurchases = 0;
    let totalOutstanding = 0;
    invs.forEach((inv) => {
      totalPurchases += Number(inv.grandTotal || 0);
      totalOutstanding += Number(inv.subTotal || 0);
      if (inv.date) {
        if (!firstDate || inv.date < firstDate) firstDate = inv.date;
        if (!lastDate || inv.date > lastDate) lastDate = inv.date;
      }
    });

    const name = String(latest.customerName || "").trim() || "Unknown";
    const phone = String(latest.phone || "").trim();
    const address = String(latest.address || "").trim();
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join('') || 'C';

    return {
      key,
      id: makeCustomerId(key),
      name,
      phone,
      address,
      initials,
      firstDate,
      lastDate,
      totalPurchases,
      totalOutstanding,
      totalPaid: totalPurchases - totalOutstanding,
      invoiceCount: invs.length,
      invoices: sorted
    };
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function renderCustomer(c) {
    setText("customerName", c.name);
    setText("customerId", "Customer ID: " + c.id);
    setText("customerAvatar", c.initials);
    setText("customerPhone", c.phone || "-");
    setText("customerAddress", c.address || "-");
    setText("customerSince", formatDate(c.firstDate));
    setText("statTotalPurchases", formatMoney(c.totalPurchases));
    setText("statTotalPaid", formatMoney(c.totalPaid));
    setText("statOutstanding", formatMoney(c.totalOutstanding));
    setText("statInvoiceCount", String(c.invoiceCount));

    // details section
    setText("infoFullName", c.name);
    setText("infoPhone", c.phone || "-");
    setText("infoAddress", c.address || "-");
    setText("infoId", c.id);
    setText("infoFirstPurchase", formatDate(c.firstDate));
    setText("infoLastPurchase", formatDate(c.lastDate));

    const statusEl = document.getElementById("customerStatusBadge");
    if (statusEl) {
      const outstanding = c.totalOutstanding;
      if (outstanding <= 0.005) {
        statusEl.textContent = "Paid Up";
        statusEl.style.background = "#e9f5ed";
        statusEl.style.color = "#267442";
      } else {
        statusEl.textContent = "Has Outstanding";
        statusEl.style.background = "#fff3e0";
        statusEl.style.color = "#b45309";
      }
    }

    const recordCount = document.getElementById("invoiceRecordCount");
    if (recordCount) recordCount.textContent = c.invoiceCount + (c.invoiceCount === 1 ? " Invoice" : " Invoices");

    renderInvoices(c.invoices);
  }

  function renderInvoices(invoices) {
    const tbody = document.getElementById("customerInvoicesBody");
    if (!tbody) return;

    if (invoices.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:24px; color:#888;">No invoices for this customer.</td></tr>';
      return;
    }

    tbody.innerHTML = invoices.map((inv) => {
      const status = inv.status === "EDITED" ? "EDITED" : "ORIGINAL";
      const badgeClass = status === "EDITED" ? "badge-edited" : "badge-original";
      return `
        <tr>
          <td>${escapeHtml(inv.invoiceNumber || "-")}</td>
          <td>${escapeHtml(formatDate(inv.date))}</td>
          <td>${escapeHtml(formatMoney(inv.grandTotal))}</td>
          <td>${escapeHtml(formatMoney(inv.subTotal))}</td>
          <td><span class="status-badge ${badgeClass}">${status}</span></td>
          <td><button class="action-btn" data-invoice-id="${escapeHtml(inv.id || "")}">View</button></td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-invoice-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-invoice-id");
        const inv = invoices.find((x) => String(x.id) === String(id));
        if (!inv) return;
        sessionStorage.setItem("currentInvoice", JSON.stringify(inv));
        window.location.href = "invoice-preview.html";
      });
    });
  }

  function applyInvoiceFilter(allInvoices) {
    const from = document.getElementById("filterFromDate")?.value || "";
    const to = document.getElementById("filterToDate")?.value || "";
    return allInvoices.filter((inv) => {
      if (!inv.date) return !(from || to);
      if (from && inv.date < from) return false;
      if (to && inv.date > to) return false;
      return true;
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const key = sessionStorage.getItem("selectedCustomerKey");
    const invoices = getInvoices();

    if (!key) {
      // No customer selected - show friendly message
      setText("customerName", "No customer selected");
      setText("customerId", "Go back to Customers and select one.");
      const tbody = document.getElementById("customerInvoicesBody");
      if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:24px; color:#888;">No customer selected.</td></tr>';
      return;
    }

    const customer = buildCustomer(key, invoices);
    if (!customer) {
      setText("customerName", "Customer not found");
      setText("customerId", "This customer may have been removed.");
      const tbody = document.getElementById("customerInvoicesBody");
      if (tbody) tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:24px; color:#888;">No data.</td></tr>';
      return;
    }

    function refresh() {
      // recompute from storage so it's fresh
      const fresh = buildCustomer(key, getInvoices());
      if (!fresh) return;
      // apply date filter on the list
      const filtered = applyInvoiceFilter(fresh.invoices);
      // render header/stats with full customer but table with filtered
      renderCustomer({ ...fresh, invoices: filtered });
      // but keep totals reflecting full customer; override table render already done
      // fix: renderCustomer sets totals from passed object, so pass full totals but filtered list
      // easier: manually set table after
      // Re-render properly:
      setText("customerName", fresh.name);
      setText("customerId", "Customer ID: " + fresh.id);
      setText("customerAvatar", fresh.initials);
      setText("customerPhone", fresh.phone || "-");
      setText("customerAddress", fresh.address || "-");
      setText("customerSince", formatDate(fresh.firstDate));
      setText("statTotalPurchases", formatMoney(fresh.totalPurchases));
      setText("statTotalPaid", formatMoney(fresh.totalPaid));
      setText("statOutstanding", formatMoney(fresh.totalOutstanding));
      setText("statInvoiceCount", String(fresh.invoiceCount));
      setText("infoFullName", fresh.name);
      setText("infoPhone", fresh.phone || "-");
      setText("infoAddress", fresh.address || "-");
      setText("infoId", fresh.id);
      setText("infoFirstPurchase", formatDate(fresh.firstDate));
      setText("infoLastPurchase", formatDate(fresh.lastDate));
      const statusEl = document.getElementById("customerStatusBadge");
      if (statusEl) {
        if (fresh.totalOutstanding <= 0.005) {
          statusEl.textContent = "Paid Up";
          statusEl.style.background = "#e9f5ed";
          statusEl.style.color = "#267442";
        } else {
          statusEl.textContent = "Has Outstanding";
          statusEl.style.background = "#fff3e0";
          statusEl.style.color = "#b45309";
        }
      }
      const recordCount = document.getElementById("invoiceRecordCount");
      if (recordCount) recordCount.textContent = filtered.length + (filtered.length === 1 ? " Invoice" : " Invoices") + (filtered.length !== fresh.invoices.length ? " (filtered)" : "");
      renderInvoices(filtered);
    }

    document.getElementById("applyInvoiceFilterBtn")?.addEventListener("click", refresh);
    document.getElementById("resetInvoiceFilterBtn")?.addEventListener("click", () => {
      const f = document.getElementById("filterFromDate"); if (f) f.value = "";
      const t = document.getElementById("filterToDate"); if (t) t.value = "";
      refresh();
    });

    document.getElementById("printDetailsBtn")?.addEventListener("click", () => {
      window.print();
    });

    refresh();
  });
})();
