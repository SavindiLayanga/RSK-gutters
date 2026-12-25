// Shared local storage helpers for RSK Gutters Invoice Generator
(function (global) {
  const INVOICES_KEY = "invoices";
  const SETTINGS_KEY = "rskSettings";

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed == null ? fallback : parsed;
    } catch (e) {
      console.error("Unable to read " + key, e);
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  const api = {
    getInvoices() {
      const data = readJson(INVOICES_KEY, []);
      return Array.isArray(data) ? data : [];
    },
    saveInvoices(invoices) {
      writeJson(INVOICES_KEY, invoices);
    },
    getInvoiceById(id) {
      return this.getInvoices().find(inv => String(inv.id) === String(id)) || null;
    },
    deleteInvoice(id) {
      this.saveInvoices(this.getInvoices().filter(inv => String(inv.id) !== String(id)));
    },
    getSettings() {
      const data = readJson(SETTINGS_KEY, {});
      return data && typeof data === "object" ? data : {};
    },
    saveSettings(settings) {
      writeJson(SETTINGS_KEY, settings);
    },
    formatMoney(amount) {
      return "Rs. " + Number(amount || 0).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    },
    formatDate(date) {
      if (!date) return "-";
      const d = new Date(String(date).length === 10 ? date + "T00:00:00" : date);
      if (Number.isNaN(d.getTime())) return "-";
      return d.toLocaleDateString("en-GB");
    }
  };

  global.RskApi = api;
})(window);
