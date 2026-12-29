(function () {
  const form = document.getElementById("loginForm");
  const errorBox = document.getElementById("loginError");
  const loginBtn = document.getElementById("loginBtn");

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.add("show");
  }

  function clearError() {
    errorBox.textContent = "";
    errorBox.classList.remove("show");
  }

  // Seed the initial account on load
  RskAuth.ensureSeed();

  // If already signed in, go straight to dashboard
  if (RskAuth.isAuthenticated()) {
    window.location.replace("index.html");
    return;
  }

  document.getElementById("username").focus();

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearError();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    if (!username || !password) {
      showError("Please enter both username and password.");
      return;
    }

    loginBtn.disabled = true;
    loginBtn.textContent = "Signing in...";

    // Let the "Signing in..." state paint before PBKDF2 verification runs.
    setTimeout(() => {
      const result = RskAuth.login(username, password);

      if (!result.ok) {
        showError(result.error);
        loginBtn.disabled = false;
        loginBtn.textContent = "Sign In";
        return;
      }

      RskAuth.setRemember(document.getElementById("rememberMe").checked ? result.serialized : null);
      window.location.href = "index.html";
    }, 30);
  });
})();
