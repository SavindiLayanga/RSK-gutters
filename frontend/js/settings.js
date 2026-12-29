(function () {
  const SETTINGS_KEY = "rskSettings";

  function getSettings() {
    try {
      return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    } catch (e) {
      return {};
    }
  }

  function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function getInvoices() {
    try {
      const parsed = JSON.parse(localStorage.getItem("invoices") || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function updateDataSummary() {
    const invoices = getInvoices();
    const el = document.getElementById("dataSummary");
    if (el) el.textContent = invoices.length + (invoices.length === 1 ? " invoice" : " invoices") + " stored in this browser.";
  }

  document.addEventListener("DOMContentLoaded", () => {
    const s = getSettings();
    document.getElementById("settingBusinessName").value = s.businessName || "RSK Gutters";
    document.getElementById("settingPhone").value = s.phone || "077 0095180 / 074 4063752";
    document.getElementById("settingWhatsapp").value = s.whatsapp || s.phone || "077 0095180 / 074 4063752";
    document.getElementById("settingFooter").value = s.footer || "\u00A9 2026 RSK Gutters. All Rights Reserved.";

    document.getElementById("settingsForm").addEventListener("submit", (e) => {
      e.preventDefault();
      saveSettings({
        businessName: document.getElementById("settingBusinessName").value.trim(),
        phone: document.getElementById("settingPhone").value.trim(),
        whatsapp: document.getElementById("settingWhatsapp").value.trim(),
        footer: document.getElementById("settingFooter").value.trim()
      });
      alert("Settings saved.");
    });

    document.getElementById("exportBtn").addEventListener("click", () => {
      const data = {
        exportedAt: new Date().toISOString(),
        invoices: getInvoices(),
        settings: getSettings()
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "rsk-invoices-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    document.getElementById("importBtn").addEventListener("click", () => {
      document.getElementById("importFile").click();
    });

    document.getElementById("importFile").addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          const invoices = Array.isArray(data) ? data : data.invoices;
          if (!Array.isArray(invoices)) throw new Error("Invalid backup format");
          if (!confirm("Importing will replace all existing invoices. Continue?")) return;
          localStorage.setItem("invoices", JSON.stringify(invoices));
          if (data.settings && !Array.isArray(data)) {
            saveSettings(data.settings);
          }
          alert("Imported " + invoices.length + " invoices.");
          updateDataSummary();
        } catch (err) {
          alert("Unable to import backup: " + err.message);
        }
        e.target.value = "";
      };
      reader.readAsText(file);
    });

    const clearModal = document.getElementById("clearPasswordModal");
    const clearForm = document.getElementById("clearPasswordForm");
    const clearPasswordInput = document.getElementById("clearPasswordInput");
    const clearPasswordError = document.getElementById("clearPasswordError");
    const clearPasswordCancel = document.getElementById("clearPasswordCancel");

    function openClearModal() {
      clearPasswordInput.value = "";
      clearPasswordError.hidden = true;
      clearModal.hidden = false;
      clearPasswordInput.focus();
    }

    function closeClearModal() {
      clearModal.hidden = true;
      clearPasswordInput.value = "";
      clearPasswordError.hidden = true;
    }

    document.getElementById("clearDataBtn").addEventListener("click", openClearModal);
    clearPasswordCancel.addEventListener("click", closeClearModal);

    clearModal.addEventListener("click", (e) => {
      if (e.target === clearModal) closeClearModal();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !clearModal.hidden) closeClearModal();
    });

    clearForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const password = clearPasswordInput.value;
      const valid = !!(window.RskAuth && RskAuth.verifyPassword(password));

      if (!valid) {
        clearPasswordError.hidden = false;
        clearPasswordInput.value = "";
        clearPasswordInput.focus();
        return;
      }

      const count = getInvoices().length;
      if (!confirm("Permanently delete all " + count + " invoices and their work photos from this browser?")) {
        closeClearModal();
        return;
      }

      localStorage.removeItem("invoices");
      Object.keys(localStorage).filter(k => k.startsWith("invoiceCounter_")).forEach(k => localStorage.removeItem(k));
      if (window.RskPhotoStorage && typeof RskPhotoStorage.clearAllPhotos === "function") {
        await RskPhotoStorage.clearAllPhotos();
      }

      closeClearModal();
      alert("All invoice data cleared.");
      updateDataSummary();
    });

    updateDataSummary();
  });
})();
