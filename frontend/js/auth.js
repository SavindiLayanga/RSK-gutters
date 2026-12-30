// Single admin account authentication (no sign-up)
// Passwords are stored as salted PBKDF2-HMAC-SHA256 hashes; plain text is never stored.
(function (global) {
  const USERS_KEY = "rskUsers";
  const SESSION_KEY = "rskSession";
  const REMEMBER_KEY = "rskRememberSession";
  const LOCKOUT_KEY = "rskAuthLockout";

  const ADMIN_USERNAME = "admin";
  const ADMIN_PASSWORD = "admin123"; // Initial password only; change in Settings.
  const ADMIN_SALT = "rsk-admin-only"; // Legacy seed salt
  const PBKDF2_ITERATIONS = 100000;
  const MAX_FAILED_ATTEMPTS = 5;
  const LOCKOUT_MS = 60000;

  // --- Pure JS SHA-256 / PBKDF2 (works on http://, https:// and file://) ---
  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function sha256(bytes) {
    const len = bytes.length;
    const paddedLen = Math.ceil((len + 9) / 64) * 64;
    const buf = new Uint8Array(paddedLen);
    buf.set(bytes);
    buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, Math.floor(len / 0x20000000));
    view.setUint32(paddedLen - 4, (len << 3) >>> 0);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let off = 0; off < paddedLen; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15];
        const y = w[i - 2];
        const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let i = 0; i < 64; i++) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }

    return new Uint8Array([
      h0 >>> 24, (h0 >>> 16) & 255, (h0 >>> 8) & 255, h0 & 255,
      h1 >>> 24, (h1 >>> 16) & 255, (h1 >>> 8) & 255, h1 & 255,
      h2 >>> 24, (h2 >>> 16) & 255, (h2 >>> 8) & 255, h2 & 255,
      h3 >>> 24, (h3 >>> 16) & 255, (h3 >>> 8) & 255, h3 & 255,
      h4 >>> 24, (h4 >>> 16) & 255, (h4 >>> 8) & 255, h4 & 255,
      h5 >>> 24, (h5 >>> 16) & 255, (h5 >>> 8) & 255, h5 & 255,
      h6 >>> 24, (h6 >>> 16) & 255, (h6 >>> 8) & 255, h6 & 255,
      h7 >>> 24, (h7 >>> 16) & 255, (h7 >>> 8) & 255, h7 & 255
    ]);
  }

  function hmacSha256(key, message) {
    let k = key;
    if (k.length > 64) k = sha256(k);
    const block = new Uint8Array(64);
    block.set(k);
    const inner = new Uint8Array(64 + message.length);
    for (let i = 0; i < 64; i++) inner[i] = block[i] ^ 0x36;
    inner.set(message, 64);
    const innerHash = sha256(inner);
    const outer = new Uint8Array(96);
    for (let i = 0; i < 64; i++) outer[i] = block[i] ^ 0x5c;
    outer.set(innerHash, 64);
    return sha256(outer);
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str);
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
        out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
    }
    return new Uint8Array(out);
  }

  function pbkdf2Sha256(password, saltHex, iterations) {
    const pwBytes = utf8Bytes(String(password || ""));
    const salt = new Uint8Array(saltHex.match(/.{2}/g).map((h) => parseInt(h, 16)));
    const msg = new Uint8Array(salt.length + 4);
    msg.set(salt);
    msg[salt.length + 3] = 1; // block index 1 (big endian)
    let u = hmacSha256(pwBytes, msg);
    const derived = new Uint8Array(u);
    for (let i = 1; i < iterations; i++) {
      u = hmacSha256(pwBytes, u);
      for (let j = 0; j < 32; j++) derived[j] ^= u[j];
    }
    return toHex(derived);
  }

  function toHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function randomHex(byteCount) {
    const bytes = new Uint8Array(byteCount);
    if (global.crypto && typeof global.crypto.getRandomValues === "function") {
      global.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < byteCount; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    return toHex(bytes);
  }

  // Legacy FNV-style hash kept only to verify/migrate accounts seeded by older versions.
  function hashPassword(password, salt) {
    const input = (salt || "rsk") + "::" + String(password || "");
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < input.length; i++) {
      const c = input.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= c + i;
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  }

  function makePasswordHash(password) {
    const salt = randomHex(16);
    return "pbkdf2$" + PBKDF2_ITERATIONS + "$" + salt + "$" +
      pbkdf2Sha256(password, salt, PBKDF2_ITERATIONS);
  }

  function constantTimeEqual(a, b) {
    const x = String(a || "");
    const y = String(b || "");
    if (x.length !== y.length) return false;
    let diff = 0;
    for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
    return diff === 0;
  }

  function getUsers() {
    try {
      const parsed = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function getAdmin() {
    const users = getUsers();
    return users.find((u) => u.username === ADMIN_USERNAME) || null;
  }

  function readStoredHash(admin, password) {
    if (!admin || !admin.passwordHash) return { ok: false };
    const stored = String(admin.passwordHash);
    if (stored.startsWith("pbkdf2$")) {
      const parts = stored.split("$");
      if (parts.length !== 4) return { ok: false };
      const iterations = Number(parts[1]);
      if (!Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) return { ok: false };
      const candidate = "pbkdf2$" + iterations + "$" + parts[2] + "$" +
        pbkdf2Sha256(password, parts[2], iterations);
      return { ok: constantTimeEqual(stored, candidate), legacy: false };
    }
    return {
      ok: constantTimeEqual(hashPassword(password, admin.salt || ADMIN_SALT), stored),
      legacy: true
    };
  }

  // Single fixed admin account only. No sign-up / additional accounts.
  function ensureSeed() {
    const existing = getUsers();
    if (existing.length === 1 && existing[0].username === ADMIN_USERNAME && existing[0].passwordHash) {
      const admin = existing[0];
      if (!admin.authVersion) {
        admin.authVersion = randomHex(16);
        saveUsers([admin]);
      }
      return;
    }
    saveUsers([{
      id: "user-admin",
      username: ADMIN_USERNAME,
      displayName: "RSK Admin",
      passwordHash: makePasswordHash(ADMIN_PASSWORD),
      authVersion: randomHex(16),
      role: "admin",
      createdAt: new Date().toISOString(),
      passwordChangedAt: null
    }]);
  }

  // --- Brute-force protection ---
  function getLockout() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCKOUT_KEY) || "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveLockout(data) {
    localStorage.setItem(LOCKOUT_KEY, JSON.stringify(data));
  }

  function lockoutInfo(scope) {
    const state = (getLockout()[scope]) || { fails: 0, until: 0 };
    const remainingMs = Math.max(0, Number(state.until || 0) - Date.now());
    return {
      locked: remainingMs > 0,
      remainingSeconds: Math.ceil(remainingMs / 1000),
      fails: Number(state.fails || 0)
    };
  }

  function recordFailure(scope) {
    const data = getLockout();
    const state = data[scope] || { fails: 0, until: 0 };
    const until = Number(state.until || 0);
    if (until > 0 && Date.now() > until) state.fails = 0;
    state.fails = Number(state.fails || 0) + 1;
    state.until = state.fails >= MAX_FAILED_ATTEMPTS ? Date.now() + LOCKOUT_MS : 0;
    data[scope] = state;
    saveLockout(data);
    return lockoutInfo(scope);
  }

  function clearFailures(scope) {
    const data = getLockout();
    delete data[scope];
    saveLockout(data);
  }

  // --- Password strength policy ---
  const COMMON_PASSWORDS = [
    "admin123", "admin1234", "admin@123", "password", "password123", "passw0rd",
    "12345678", "123456789", "1234567890", "qwerty123", "qwertyuiop", "letmein",
    "welcome1", "iloveyou", "abc12345", "11111111", "00000000", "rskgutter", "rskguiters"
  ];

  function validatePasswordStrength(password, currentPassword) {
    const value = String(password || "");
    const rules = {
      minLength: value.length >= 12,
      maxLength: value.length <= 128,
      uppercase: /[A-Z]/.test(value),
      lowercase: /[a-z]/.test(value),
      number: /[0-9]/.test(value),
      symbol: /[^A-Za-z0-9\s]/.test(value),
      noSpaces: !/^\s|\s$/.test(value),
      notCommon: !COMMON_PASSWORDS.includes(value.toLowerCase()),
      notUsername: !value.toLowerCase().includes(ADMIN_USERNAME),
      notCurrent: !currentPassword || value !== currentPassword
    };

    const failed = Object.keys(rules).filter((k) => !rules[k]);
    let error = "";
    if (failed.length) {
      if (!rules.minLength) error = "New password must be at least 12 characters.";
      else if (!rules.maxLength) error = "New password must be 128 characters or fewer.";
      else if (!rules.notCurrent) error = "New password must be different from the current password.";
      else if (!rules.notCommon) error = "This password is too common. Choose a stronger one.";
      else if (!rules.notUsername) error = "Do not include the username in your password.";
      else if (!rules.noSpaces) error = "Password cannot start or end with a space.";
      else error = "Use uppercase, lowercase, a number and a special character.";
    }
    const score = Object.values(rules).filter(Boolean).length;
    return { ok: failed.length === 0, rules, error, score, total: Object.keys(rules).length };
  }

  function login(username, password) {
    const lock = lockoutInfo("login");
    if (lock.locked) {
      return { ok: false, error: "Too many failed attempts. Try again in " + lock.remainingSeconds + " seconds." };
    }
    ensureSeed();
    const clean = String(username || "").trim().toLowerCase();
    const admin = getAdmin();
    if (clean !== ADMIN_USERNAME || !readStoredHash(admin, password).ok) {
      const info = recordFailure("login");
      return {
        ok: false,
        error: info.locked
          ? "Too many failed attempts. Try again in " + info.remainingSeconds + " seconds."
          : "Invalid username or password."
      };
    }
    clearFailures("login");

    // Upgrade legacy hash on first successful login.
    if (readStoredHash(admin, password).legacy) {
      admin.passwordHash = makePasswordHash(password);
      saveUsers([admin]);
    }

    const session = {
      id: "user-admin",
      username: ADMIN_USERNAME,
      displayName: "RSK Admin",
      role: "admin",
      authVersion: admin.authVersion,
      loginAt: new Date().toISOString()
    };
    const serialized = JSON.stringify(session);
    sessionStorage.setItem(SESSION_KEY, serialized);
    return { ok: true, user: session, serialized: serialized };
  }

  function verifyPassword(password) {
    const lock = lockoutInfo("password");
    if (lock.locked) return false;
    ensureSeed();
    const admin = getAdmin();
    const result = readStoredHash(admin, password);
    if (!result.ok) {
      recordFailure("password");
      return false;
    }
    clearFailures("password");
    if (result.legacy) {
      admin.passwordHash = makePasswordHash(password);
      saveUsers([admin]);
    }
    return true;
  }

  function changePassword(currentPassword, newPassword) {
    const lock = lockoutInfo("password");
    if (lock.locked) {
      return { ok: false, error: "Too many failed attempts. Try again in " + lock.remainingSeconds + " seconds." };
    }
    ensureSeed();
    const admin = getAdmin();
    if (!readStoredHash(admin, currentPassword).ok) {
      const info = recordFailure("password");
      return {
        ok: false,
        error: info.locked
          ? "Too many failed attempts. Try again in " + info.remainingSeconds + " seconds."
          : "Current password is incorrect."
      };
    }

    const strength = validatePasswordStrength(newPassword, currentPassword);
    if (!strength.ok) return { ok: false, error: strength.error };

    admin.passwordHash = makePasswordHash(newPassword);
    admin.authVersion = randomHex(16);
    admin.passwordChangedAt = new Date().toISOString();
    saveUsers([admin]);
    clearFailures("password");
    clearFailures("login");

    // Invalidate remembered sessions and other browser tabs; keep this tab signed in.
    localStorage.removeItem(REMEMBER_KEY);
    const rawSession = sessionStorage.getItem(SESSION_KEY);
    if (rawSession) {
      try {
        const user = JSON.parse(rawSession);
        user.authVersion = admin.authVersion;
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
      } catch (e) {
        sessionStorage.removeItem(SESSION_KEY);
      }
    }

    return { ok: true };
  }

  function setRemember(session) {
    if (session) localStorage.setItem(REMEMBER_KEY, JSON.stringify(session));
    else localStorage.removeItem(REMEMBER_KEY);
  }

  function currentUser() {
    const fromSession = sessionStorage.getItem(SESSION_KEY);
    let user = null;
    if (fromSession) {
      try { user = JSON.parse(fromSession); } catch (e) { sessionStorage.removeItem(SESSION_KEY); }
    }
    if (!user) {
      const fromRemember = localStorage.getItem(REMEMBER_KEY);
      if (fromRemember) {
        try {
          user = JSON.parse(fromRemember);
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
        } catch (e) { localStorage.removeItem(REMEMBER_KEY); }
      }
    }
    if (!user) return null;

    // Reject sessions issued before the last password change.
    const admin = getAdmin();
    if (!admin || !user.authVersion || user.authVersion !== admin.authVersion) {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(REMEMBER_KEY);
      return null;
    }
    return user;
  }

  function isAuthenticated() {
    return !!currentUser();
  }

  function logout() {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(REMEMBER_KEY);
  }

  function requireAuth(loginUrl) {
    ensureSeed();
    if (!isAuthenticated()) {
      window.location.replace(loginUrl || "login.html");
      return false;
    }
    return true;
  }

  function injectLogoutUi() {
    const nav = document.querySelector(".nav-menu");
    if (!nav || document.getElementById("logoutNavLink")) return;

    const user = currentUser();
    const link = document.createElement("a");
    link.href = "#";
    link.id = "logoutNavLink";
    link.className = "nav-link";
    link.innerHTML = '<span>&#10132;</span> Logout' +
      (user && user.displayName ? '<small class="logout-user">' + String(user.displayName).replace(/[<>&"]/g, "") + '</small>' : '');
    link.addEventListener("click", function (e) {
      e.preventDefault();
      if (confirm("Log out of RSK Gutters?")) {
        logout();
        const loginUrl = document.body.getAttribute("data-login-url") || "login.html";
        window.location.href = loginUrl;
      }
    });
    nav.appendChild(link);
  }

  function injectMobileNav() {
    if (document.getElementById("mobileNavHeader")) return;
    const sidebar = document.querySelector(".sidebar");
    if (!sidebar) return;

    const user = currentUser();
    const header = document.createElement("header");
    header.id = "mobileNavHeader";
    header.className = "mobile-header";
    header.innerHTML =
      '<button type="button" class="mobile-menu-btn" id="mobileMenuBtn" aria-label="Open navigation menu" aria-expanded="false" aria-controls="sidebarNav">' +
        "<span></span><span></span><span></span>" +
      "</button>" +
      '<div class="mobile-brand">RSK <span>GUTTERS</span></div>' +
      (user && user.displayName ? '<small class="logout-user">' + String(user.displayName).replace(/[<>&"]/g, "") + "</small>" : "");

    const backdrop = document.createElement("div");
    backdrop.id = "mobileNavBackdrop";
    backdrop.className = "mobile-backdrop";

    document.body.insertBefore(header, document.body.firstChild);
    document.body.appendChild(backdrop);
    if (!sidebar.id) sidebar.id = "sidebarNav";

    const btn = header.querySelector("#mobileMenuBtn");

    function closeDrawer() {
      document.body.classList.remove("sidebar-open");
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-label", "Open navigation menu");
    }

    btn.addEventListener("click", function () {
      const open = !document.body.classList.contains("sidebar-open");
      document.body.classList.toggle("sidebar-open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    });

    backdrop.addEventListener("click", closeDrawer);
    sidebar.addEventListener("click", function (e) {
      if (e.target.closest("a")) closeDrawer();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeDrawer();
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 768) closeDrawer();
    });
  }

  global.RskAuth = {
    ensureSeed,
    login,
    verifyPassword,
    changePassword,
    validatePasswordStrength,
    lockoutInfo,
    setRemember,
    currentUser,
    isAuthenticated,
    logout,
    requireAuth,
    injectLogoutUi,
    injectMobileNav,
    hashPassword,
    makePasswordHash
  };

  document.addEventListener("DOMContentLoaded", function () {
    if (document.body && document.body.getAttribute("data-auth") === "protected") {
      injectMobileNav();
      injectLogoutUi();
    }
  });
})(window);
