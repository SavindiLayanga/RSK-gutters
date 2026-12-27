(function () {
  const form = document.getElementById("registerForm");
  const errorBox = document.getElementById("registerError");
  const registerBtn = document.getElementById("registerBtn");

  function showError(message) {
    errorBox.textContent = message;
    errorBox.classList.add("show");
  }

  function clearError() {
    errorBox.textContent = "";
    errorBox.classList.remove("show");
  }

  RskAuth.ensureSeed();

  if (RskAuth.isAuthenticated()) {
    window.location.replace("index.html");
    return;
  }

  document.getElementById("displayName").focus();

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearError();

    const result = RskAuth.createAccount({
      displayName: document.getElementById("displayName").value.trim(),
      username: document.getElementById("username").value.trim(),
      password: document.getElementById("password").value,
      confirmPassword: document.getElementById("confirmPassword").value
    });

    if (!result.ok) {
      showError(result.error);
      return;
    }

    const login = RskAuth.login(result.user.username, document.getElementById("password").value);
    if (login.ok) {
      RskAuth.setRemember(null);
      window.location.href = "index.html";
    } else {
      window.location.href = "login.html?created=1";
    }
  });
})();
