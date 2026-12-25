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

  function buildCustomers(invoices) {
    const map = new Map();
    invoices.forEach((inv) => {
      const key = customerKey(inv);
      if (!key) return;
      if (!map.has(key)) {
        map.set(key, {
          key: key,
          name: String(inv.customerName || "").trim() || "Unknown",
          phone: String(inv.phone || "").trim(),
          address: String(inv.address || "").trim(),
          invoices: [],
          totalPurchases: 0,
          totalOutstanding: 0,
          firstDate: inv.date || null,
          lastDate: inv.date || null,
          lastCreatedAt: inv.createdAt || null
        });
      }
      const c = map.get(key);
      c.invoices.push(inv);
      c.totalPurchases += Number(inv.grandTotal || 0);
      c.totalOutstanding += Number(inv.subTotal || 0);
      // prefer non-empty contact details (latest non-empty wins)
      if (inv.customerName && String(inv.customerName).trim()) c.name = String(inv.customerName).trim();
      if (inv.phone && String(inv.phone).trim()) c.phone = String(inv.phone).trim();
      if (inv.address && String(inv.address).trim()) c.address = String(inv.address).trim();
      if (inv.date) {
        if (!c.firstDate || inv.date < c.firstDate) c.firstDate = inv.date;
        if (!c.lastDate || inv.date > c.lastDate) c.lastDate = inv.date;
      }
      if (inv.createdAt) {
        if (!c.lastCreatedAt || inv.createdAt > c.lastCreatedAt) c.lastCreatedAt = inv.createdAt;
      }
    });

    const list = Array.from(map.values()).map((c) => {
      c.totalPaid = c.totalPurchases - c.totalOutstanding;
      c.invoiceCount = c.invoices.length;
      // stable display id derived from key
      c.id = makeCustomerId(c.key);
      return c;
    });

    // sort by last activity desc by default
    list.sort((a, b) => {
      const da = new Date(a.lastCreatedAt || a.lastDate || 0).getTime();
      const db = new Date(b.lastCreatedAt || b.lastDate || 0).getTime();
      return db - da;
    });
    return list;
  }

  function makeCustomerId(key) {
    // simple deterministic short id from key
    let hash = 0;
    const s = String(key);
    for (let i = 0; i < s.length; i++) {
      hash = ((hash << 5) - hash) + s.charCodeAt(i);
      hash |= 0;
    }
    const n = Math.abs(hash) % 100000;
    return "CUS-" + String(n).padStart(5, "0");
  }

  function getPaymentStatus(c) {
    const outstanding = Number(c.totalOutstanding || 0);
    const purchases = Number(c.totalPurchases || 0);
    if (outstanding <= 0.005) return "paid";
    if (outstanding >= purchases - 0.005) return "unpaid";
    return "partial";
  }

  function renderStats(customers) {
    const totalCustomers = customers.length;
    const totalSales = customers.reduce((s, c) => s + c.totalPurchases, 0);
    const totalPaid = customers.reduce((s, c) => s + c.totalPaid, 0);
    const totalOutstanding = customers.reduce((s, c) => s + c.totalOutstanding, 0);

    const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
    set("statTotalCustomers", String(totalCustomers));
    set("statTotalSales", formatMoney(totalSales));
    set("statTotalPaid", formatMoney(totalPaid));
    set("statTotalOutstanding", formatMoney(totalOutstanding));
    set("customerCountLabel", totalCustomers + (totalCustomers === 1 ? " Customer" : " Customers"));
  }

  function renderTable(customers, allCount) {
    const tbody = document.getElementById("customersTableBody");
    if (!tbody) return;

    if (customers.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:30px; color:#888;">No customers found.</td></tr>';
      const label = document.getElementById("customerCountLabel");
      if (label) label.textContent = "0 Customers";
      return;
    }

    tbody.innerHTML = customers.map((c) => {
      return `
        <tr>
          <td>${escapeHtml(c.id)}</td>
          <td>${escapeHtml(c.name)}</td>
          <td>${escapeHtml(c.phone || "-")}</td>
          <td>${escapeHtml(c.address || "-")}</td>
          <td>${c.invoiceCount}</td>
          <td>${escapeHtml(formatMoney(c.totalPurchases))}</td>
          <td>${escapeHtml(formatMoney(c.totalOutstanding))}</td>
          <td>
            <button class="view-btn" data-customer-key="${escapeHtml(c.key)}">View</button>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-customer-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-customer-key");
        sessionStorage.setItem("selectedCustomerKey", key);
        window.location.href = "customer-details.html";
      });
    });
  }

  function applyFilters(allCustomers) {
    const search = (document.getElementById("customerSearch")?.value || "").toLowerCase().trim();
    const sort = document.getElementById("sortFilter")?.value || "recent";
    const payment = document.getElementById("paymentFilter")?.value || "all";
    const from = document.getElementById("fromDate")?.value || "";
    const to = document.getElementById("toDate")?.value || "";

    let list = allCustomers.filter((c) => {
      const matchesSearch = !search ||
        c.name.toLowerCase().includes(search) ||
        c.phone.toLowerCase().includes(search) ||
        c.id.toLowerCase().includes(search) ||
        c.address.toLowerCase().includes(search);

      const status = getPaymentStatus(c);
      const matchesPayment = payment === "all" || status === payment;

      // date filter based on whether customer has any invoice in range
      let matchesDate = true;
      if (from || to) {
        matchesDate = c.invoices.some((inv) => {
          if (!inv.date) return false;
          if (from && inv.date < from) return false;
          if (to && inv.date > to) return false;
          return true;
        });
      }

      return matchesSearch && matchesPayment && matchesDate;
    });

    list.sort((a, b) => {
      if (sort === "oldest") {
        const da = new Date(a.firstDate || a.lastCreatedAt || 0).getTime();
        const db = new Date(b.firstDate || b.lastCreatedAt || 0).getTime();
        return da - db;
      }
      if (sort === "name") {
        return a.name.localeCompare(b.name);
      }
      // recent
      const da = new Date(a.lastCreatedAt || a.lastDate || 0).getTime();
      const db = new Date(b.lastCreatedAt || b.lastDate || 0).getTime();
      return db - da;
    });

    return list;
  }

  document.addEventListener("DOMContentLoaded", () => {
    const invoices = getInvoices();
    const allCustomers = buildCustomers(invoices);

    function refresh() {
      const filtered = applyFilters(allCustomers);
      renderStats(allCustomers);
      // show filtered count label
      const label = document.getElementById("customerCountLabel");
      if (label) {
        const n = filtered.length;
        const total = allCustomers.length;
        label.textContent = (n === total)
          ? (n + (n === 1 ? " Customer" : " Customers"))
          : (n + " of " + total + " Customers");
      }
      renderTable(filtered, allCustomers.length);
    }

    document.getElementById("customerSearch")?.addEventListener("input", refresh);
    document.getElementById("sortFilter")?.addEventListener("change", refresh);
    document.getElementById("paymentFilter")?.addEventListener("change", refresh);
    document.getElementById("applyFilterBtn")?.addEventListener("click", refresh);
    document.getElementById("resetFilterBtn")?.addEventListener("click", () => {
      const s = document.getElementById("customerSearch"); if (s) s.value = "";
      const sort = document.getElementById("sortFilter"); if (sort) sort.value = "recent";
      const p = document.getElementById("paymentFilter"); if (p) p.value = "all";
      const from = document.getElementById("fromDate"); if (from) from.value = "";
      const to = document.getElementById("toDate"); if (to) to.value = "";
      refresh();
    });

    // "Add New Customer" just takes user to create invoice (where customer is entered)
    document.getElementById("addCustomerBtn")?.addEventListener("click", () => {
      window.location.href = "create-invoice.html";
    });

    refresh();
  });
})();
