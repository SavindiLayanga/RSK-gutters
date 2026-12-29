// Standard RSK Gutters item catalog, color options and per-steel rates (per feet).
(function (global) {
  const COLORS = [
    { name: "Maroon", hex: "#7b2432" },
    { name: "Black", hex: "#1c1c1c" },
    { name: "Silver", hex: "#b8bec6" }
  ];

  const STEEL_TYPES = [
    { id: "union", label: "Union Steel (10Y Warranty)" },
    { id: "vietnam", label: "Vietnam Steel (5Y Warranty)" },
    { id: "nsteel", label: "N-Steel (No Warranty)" },
    { id: "custom", label: "Custom / Enter price manually" }
  ];

  const ITEMS = [
    { name: 'GUTTER - 18"', prices: { union: 609.50, vietnam: 511.75, nsteel: 483.00 } },
    { name: 'FLASHING 18"', prices: { union: 609.50, vietnam: 511.75, nsteel: 483.00 } },
    { name: 'WALL FLASHING 9"', prices: { union: 304.75, vietnam: 253.00, nsteel: 241.50 } },
    { name: 'W/FLASHING 12"', prices: { union: 371.45, vietnam: 304.75, nsteel: 287.50 } },
    { name: 'B/W/FLASHING 18"', prices: { union: 609.50, vietnam: 511.75, nsteel: 483.00 } },
    { name: 'V/BOARD 9"', prices: { union: 304.75, vietnam: 253.00, nsteel: 241.50 } },
    { name: 'V/BOARD 12"', prices: { union: 371.45, vietnam: 304.75, nsteel: 287.50 } },
    { name: 'DOWN PIPE 16"', prices: { union: 609.50, vietnam: 511.75, nsteel: 483.00 } },
    { name: 'DOWN PIPE 18"', prices: { union: 609.50, vietnam: 511.75, nsteel: 483.00 } },
    { name: 'PLAIN SHEET 9"', prices: { union: 304.75, vietnam: 253.00, nsteel: 241.50 } },
    { name: "RIP CAP", prices: { union: 95.00, vietnam: 95.00, nsteel: 95.00 } },
    { name: 'R/COVER 18"', prices: { union: 700.00, vietnam: 600.00, nsteel: 575.00 } },
    { name: "FLAT BAR", prices: { union: 30.00, vietnam: 30.00, nsteel: 30.00 } },
    { name: "RAIN CHAIN CUP", prices: {} },
    { name: "REMOVING", prices: {} },
    { name: "TRANSPORT", prices: {} }
  ];

  function findItem(name) {
    return ITEMS.find((item) => item.name === name) || null;
  }

  function getPrice(name, steelType) {
    const item = findItem(name);
    if (!item) return null;
    const value = item.prices[steelType];
    return typeof value === "number" ? value : null;
  }

  function findColor(name) {
    return COLORS.find((c) => c.name === name) || null;
  }

  function makeOptionValue(itemName, colorName) {
    return itemName + "|" + colorName;
  }

  function parseOptionValue(value) {
    const idx = String(value || "").lastIndexOf("|");
    if (idx === -1) return { name: String(value || ""), color: "" };
    return { name: value.slice(0, idx), color: value.slice(idx + 1) };
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  global.RskItemCatalog = {
    COLORS,
    STEEL_TYPES,
    ITEMS,
    findItem,
    getPrice,
    findColor,
    makeOptionValue,
    parseOptionValue,
    escapeHtml
  };
})(window);
