// Single admin account authentication (no sign-up)
(function (global) {
  const USERS_KEY = "rskUsers";
  const SESSION_KEY = "rskSession";
  const REMEMBER_KEY = "rskRememberSession";

  function hashPassword(password, salt) {
    const input = (salt || "rsk") + "::" + String(password || "");
    // Simple deterministic FNV-1a style hash (works on file:// and http:// without crypto.subtle)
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

  // Single fixed admin account only. No sign-up / additional accounts.
  const ADMIN_USERNAME = "admin";
  const ADMIN_PASSWORD = "admin123";
  const ADMIN_SALT = "rsk-admin-only";

  function ensureSeed() {
    const passwordHash = hashPassword(ADMIN_PASSWORD, ADMIN_SALT);
    const existing = getUsers();
    if (existing.length === 1 && existing[0].username === ADMIN_USERNAME && existing[0].passwordHash === passwordHash) {
      return;
    }
    // Always reset to exactly one admin account (removes any previously created accounts)
    saveUsers([{
      id: "user-admin",
      username: ADMIN_USERNAME,
      displayName: "RSK Admin",
      salt: ADMIN_SALT,
      passwordHash: passwordHash,
      role: "admin",
      createdAt: new Date().toISOString()
    }]);
  }

  function login(username, password) {
    ensureSeed();
    const clean = String(username || "").trim().toLowerCase();
    if (clean !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
      return { ok: false, error: "Invalid username or password." };
    }
    const session = {
      id: "user-admin",
      username: ADMIN_USERNAME,
      displayName: "RSK Admin",
      role: "admin",
      loginAt: new Date().toISOString()
    };
    const serialized = JSON.stringify(session);
    sessionStorage.setItem(SESSION_KEY, serialized);
    return { ok: true, user: session, serialized: serialized };
  }

  function verifyPassword(password) {
    ensureSeed();
    const users = getUsers();
    const admin = users.find((u) => u.username === ADMIN_USERNAME);
    if (!admin || !admin.passwordHash) return false;
    return hashPassword(password, admin.salt || ADMIN_SALT) === admin.passwordHash;
  }

  function setRemember(session) {
    if (session) localStorage.setItem(REMEMBER_KEY, JSON.stringify(session));
    else localStorage.removeItem(REMEMBER_KEY);
  }

  function currentUser() {
    const fromSession = sessionStorage.getItem(SESSION_KEY);
    if (fromSession) {
      try { return JSON.parse(fromSession); } catch (e) { sessionStorage.removeItem(SESSION_KEY); }
    }
    const fromRemember = localStorage.getItem(REMEMBER_KEY);
    if (fromRemember) {
      try {
        const user = JSON.parse(fromRemember);
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
        return user;
      } catch (e) { localStorage.removeItem(REMEMBER_KEY); }
    }
    return null;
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

  global.RskAuth = {
    ensureSeed,
    login,
    verifyPassword,
    setRemember,
    currentUser,
    isAuthenticated,
    logout,
    requireAuth,
    injectLogoutUi,
    hashPassword
  };

  document.addEventListener("DOMContentLoaded", function () {
    if (document.body && document.body.getAttribute("data-auth") === "protected") {
      injectLogoutUi();
    }
  });
})(window);
