// Shared authentication helpers (localStorage based, ready for future account creation)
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

  function ensureSeed() {
    const users = getUsers();
    if (users.length > 0) return;
    const salt = "rsk-admin-default";
    saveUsers([{
      id: "user-admin",
      username: "admin",
      displayName: "RSK Admin",
      salt: salt,
      passwordHash: hashPassword("admin123", salt),
      role: "admin",
      createdAt: new Date().toISOString()
    }]);
  }

  function findUser(username) {
    const clean = String(username || "").trim().toLowerCase();
    return getUsers().find(u => String(u.username || "").trim().toLowerCase() === clean) || null;
  }

  function createAccount(data) {
    ensureSeed();
    const username = String(data.username || "").trim();
    const displayName = String(data.displayName || "").trim() || username;
    const password = String(data.password || "");

    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
      return { ok: false, error: "Username must be 3-30 characters (letters, numbers, _, ., -)." };
    }
    if (findUser(username)) {
      return { ok: false, error: "That username is already taken." };
    }
    if (password.length < 6) {
      return { ok: false, error: "Password must be at least 6 characters." };
    }
    if (password !== data.confirmPassword) {
      return { ok: false, error: "Passwords do not match." };
    }

    const salt = "rsk-" + cryptoRandom() + "-" + Date.now();
    const user = {
      id: "user-" + cryptoRandom(),
      username: username,
      displayName: displayName,
      salt: salt,
      passwordHash: hashPassword(password, salt),
      role: "user",
      createdAt: new Date().toISOString()
    };

    const users = getUsers();
    users.push(user);
    saveUsers(users);
    return { ok: true, user: user };
  }

  function cryptoRandom() {
    try {
      const arr = new Uint32Array(2);
      if (global.crypto && global.crypto.getRandomValues) {
        global.crypto.getRandomValues(arr);
        return arr[0].toString(16) + arr[1].toString(16);
      }
    } catch (e) {}
    return Math.random().toString(16).slice(2) + Math.random().toString(16).slice(2);
  }

  function login(username, password) {
    ensureSeed();
    const user = findUser(username);
    if (!user) return { ok: false, error: "Invalid username or password." };
    if (hashPassword(password, user.salt) !== user.passwordHash) {
      return { ok: false, error: "Invalid username or password." };
    }
    const session = {
      id: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      role: user.role || "user",
      loginAt: new Date().toISOString()
    };
    const serialized = JSON.stringify(session);
    sessionStorage.setItem(SESSION_KEY, serialized);
    // Keep remember flag separately so caller can decide
    return { ok: true, user: session, serialized: serialized };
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
    createAccount,
    login,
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
