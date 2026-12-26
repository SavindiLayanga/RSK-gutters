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

  function formatShortMoney(amount) {
    const n = Number(amount || 0);
    if (n >= 1000000) return "Rs. " + (n / 1000000).toFixed(1) + "M";
    if (n >= 1000) return "Rs. " + (n / 1000).toFixed(1) + "k";
    return "Rs. " + n.toFixed(0);
  }

  function monthKey(dateStr) {
    if (!dateStr) return null;
    const d = new Date(dateStr + "T00:00:00");
    if (Number.isNaN(d.getTime())) return null;
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  function monthLabel(key) {
    const [y, m] = key.split("-").map(Number);
    const names = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    return names[(m - 1)] + " " + String(y).slice(-2);
  }

  function getCustomerKey(inv) {
    const phone = String(inv.phone || "").replace(/\D/g, "");
    if (phone) return "p:" + phone;
    const name = String(inv.customerName || "").trim().toLowerCase();
    return name ? "n:" + name : null;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function computeStats(invoices) {
    const totalInvoices = invoices.length;
    const totalRevenue = invoices.reduce((sum, inv) => sum + Number(inv.grandTotal || 0), 0);
    const totalOutstanding = invoices.reduce((sum, inv) => sum + Number(inv.subTotal || 0), 0);
    const totalReceived = Math.max(totalRevenue - totalOutstanding, 0);
    const customerKeys = new Set();
    invoices.forEach((inv) => { const k = getCustomerKey(inv); if (k) customerKeys.add(k); });
    const avgInvoice = totalInvoices ? totalRevenue / totalInvoices : 0;
    return { totalInvoices, totalRevenue, totalOutstanding, totalReceived, totalCustomers: customerKeys.size, avgInvoice };
  }

  function renderStats(stats) {
    const set = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
    set("statTotalInvoices", String(stats.totalInvoices));
    set("statTotalRevenue", formatMoney(stats.totalRevenue));
    set("statTotalReceived", formatMoney(stats.totalReceived));
    set("statOutstanding", formatMoney(stats.totalOutstanding));
    set("statTotalCustomers", String(stats.totalCustomers));
    set("statAvgInvoice", formatMoney(stats.avgInvoice));
  }

  function getLastNMonths(n) {
    const now = new Date();
    const keys = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      keys.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"));
    }
    return keys;
  }

  function groupByMonth(invoices, keys) {
    const map = {};
    keys.forEach(k => { map[k] = { revenue: 0, count: 0 }; });
    invoices.forEach(inv => {
      const k = monthKey(inv.date);
      if (k && map[k]) {
        map[k].revenue += Number(inv.grandTotal || 0);
        map[k].count += 1;
      }
    });
    return keys.map(k => ({ key: k, label: monthLabel(k), revenue: map[k].revenue, count: map[k].count }));
  }

  function renderRevenueChart(invoices) {
    const container = document.getElementById("revenueChart");
    if (!container) return;
    const data = groupByMonth(invoices, getLastNMonths(6));
    const max = Math.max(...data.map(d => d.revenue), 1);
    const best = Math.max(...data.map(d => d.revenue));

    container.innerHTML = data.map(d => {
      const pct = (d.revenue / max) * 100;
      const height = Math.max(pct, d.revenue > 0 ? 4 : 1);
      const isBest = d.revenue > 0 && d.revenue === best;
      return `
        <div class="chart-col">
          <div class="chart-bar-wrap">
            <div class="chart-bar ${isBest ? 'bar-best' : ''}" style="height:${height}%" title="${formatMoney(d.revenue)}">
              <span class="chart-bar-value">${d.revenue > 0 ? formatShortMoney(d.revenue) : ''}</span>
            </div>
          </div>
          <div class="chart-label">${d.label}</div>
          <div class="chart-sub">${d.count} sale${d.count === 1 ? '' : 's'}</div>
        </div>
      `;
    }).join("");
  }

  function renderBestMonths(invoices) {
    const container = document.getElementById("bestMonthsChart");
    if (!container) return;

    const map = new Map();
    invoices.forEach(inv => {
      const k = monthKey(inv.date);
      if (!k) return;
      if (!map.has(k)) map.set(k, { key: k, revenue: 0, count: 0 });
      const m = map.get(k);
      m.revenue += Number(inv.grandTotal || 0);
      m.count += 1;
    });

    const list = Array.from(map.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    if (list.length === 0) {
      container.innerHTML = '<p class="empty-chart">No sales data yet.</p>';
      return;
    }

    const max = Math.max(...list.map(m => m.revenue), 1);
    container.innerHTML = `
      <div class="hbar-group">
        ${list.map((m, index) => {
          const pct = (m.revenue / max) * 100;
          return `
            <div class="hbar-row">
              <div class="hbar-label">
                <span><span class="rank-badge">${index + 1}</span> ${monthLabel(m.key)} <small class="muted">(${m.count} sale${m.count === 1 ? '' : 's'})</small></span>
                <strong>${formatMoney(m.revenue)}</strong>
              </div>
              <div class="hbar-track"><div class="hbar-fill ${index === 0 ? 'fill-best' : ''}" style="width:${pct}%;"></div></div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderIncomeChart(invoices) {
    const container = document.getElementById("incomeChart");
    if (!container) return;
    const totalRevenue = invoices.reduce((s, i) => s + Number(i.grandTotal || 0), 0);
    const totalOutstanding = invoices.reduce((s, i) => s + Number(i.subTotal || 0), 0);
    const totalReceived = Math.max(totalRevenue - totalOutstanding, 0);
    const max = Math.max(totalRevenue, 1);
    const receivedPct = (totalReceived / max) * 100;
    const outPct = (totalOutstanding / max) * 100;

    container.innerHTML = `
      <div class="hbar-group">
        <div class="hbar-row">
          <div class="hbar-label"><span>Total Sales</span><strong>${formatMoney(totalRevenue)}</strong></div>
          <div class="hbar-track"><div class="hbar-fill" style="width:100%; background:#4a5568;"></div></div>
        </div>
        <div class="hbar-row">
          <div class="hbar-label"><span>Income Received</span><strong>${formatMoney(totalReceived)}</strong></div>
          <div class="hbar-track"><div class="hbar-fill" style="width:${receivedPct}%; background:#2f855a;"></div></div>
        </div>
        <div class="hbar-row">
          <div class="hbar-label"><span>Outstanding Balance</span><strong>${formatMoney(totalOutstanding)}</strong></div>
          <div class="hbar-track"><div class="hbar-fill" style="width:${outPct}%; background:#c05621;"></div></div>
        </div>
      </div>
      <div class="income-note">
        <span>Collection rate:</span>
        <strong>${totalRevenue > 0 ? ((totalReceived / totalRevenue) * 100).toFixed(1) : '0.0'}%</strong>
      </div>
    `;
  }

  function renderTopCustomers(invoices) {
    const container = document.getElementById("topCustomersChart");
    if (!container) return;
    const map = new Map();
    invoices.forEach(inv => {
      const key = getCustomerKey(inv);
      if (!key) return;
      const name = String(inv.customerName || "Unknown").trim() || "Unknown";
      if (!map.has(key)) map.set(key, { name, total: 0, count: 0 });
      const c = map.get(key);
      c.total += Number(inv.grandTotal || 0);
      c.count += 1;
      if (inv.customerName) c.name = String(inv.customerName).trim();
    });
    const list = Array.from(map.values()).sort((a, b) => b.total - a.total).slice(0, 5);
    if (list.length === 0) {
      container.innerHTML = '<p class="empty-chart">No customer data yet.</p>';
      return;
    }
    const max = Math.max(...list.map(c => c.total), 1);
    container.innerHTML = `
      <div class="hbar-group">
        ${list.map(c => {
          const pct = (c.total / max) * 100;
          return `
            <div class="hbar-row">
              <div class="hbar-label"><span>${escapeHtml(c.name)} <small class="muted">(${c.count} invoice${c.count === 1 ? '' : 's'})</small></span><strong>${formatMoney(c.total)}</strong></div>
              <div class="hbar-track"><div class="hbar-fill" style="width:${pct}%; background:#3182ce;"></div></div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderSummary(invoices) {
    const el = document.getElementById("analyticsSummary");
    if (!el) return;
    if (invoices.length === 0) {
      el.textContent = "No invoice data yet. Create an invoice to see analytics.";
      return;
    }
    const dates = invoices.map(i => i.date).filter(Boolean).sort();
    const from = dates[0];
    const to = dates[dates.length - 1];
    const fmt = (d) => { const p = new Date(d + "T00:00:00"); return Number.isNaN(p.getTime()) ? d : p.toLocaleDateString("en-GB"); };
    el.textContent = `Showing analytics for ${invoices.length} invoice(s) from ${fmt(from)} to ${fmt(to)}.`;
  }

  document.addEventListener("DOMContentLoaded", () => {
    const invoices = getInvoices();
    renderStats(computeStats(invoices));
    renderSummary(invoices);
    renderRevenueChart(invoices);
    renderBestMonths(invoices);
    renderIncomeChart(invoices);
    renderTopCustomers(invoices);
  });
})();
