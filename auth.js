// BillPay Tracker password recovery
(() => {
  const $ = id => document.getElementById(id);

  function showStatus(text, ok = false) {
    const el = $("recoveryStatus") || $("loginError");
    if (!el) return;
    el.textContent = text;
    if (ok) el.style.color = "inherit";
  }

  function showRecoveryForm() {
    const loginPage = $("loginPage");
    const appShell = $("appShell");
    const form = $("loginForm");
    if (!loginPage || !form) return;

    loginPage.classList.remove("hidden");
    if (appShell) appShell.classList.add("hidden");

    form.innerHTML = `
      <div>
        <span class="eyebrow">Password recovery</span>
        <h2>Choose a new password</h2>
        <p class="muted">Enter your new BillPay password below.</p>
      </div>
      <label>New password
        <input id="newPassword" type="password" autocomplete="new-password" minlength="6" required>
      </label>
      <label>Confirm new password
        <input id="confirmPassword" type="password" autocomplete="new-password" minlength="6" required>
      </label>
      <button class="primary" id="saveNewPassword" type="submit">Save new password</button>
      <div id="recoveryError" class="form-error"></div>
    `;

    form.onsubmit = async e => {
      e.preventDefault();
      const password = $("newPassword").value;
      const confirm = $("confirmPassword").value;
      const errorBox = $("recoveryError");

      if (password.length < 6) {
        errorBox.textContent = "Password must be at least 6 characters.";
        return;
      }
      if (password !== confirm) {
        errorBox.textContent = "The passwords do not match.";
        return;
      }

      const button = $("saveNewPassword");
      button.disabled = true;
      button.textContent = "Saving...";

      const { error } = await window.billpaySupabase.auth.updateUser({ password });

      if (error) {
        button.disabled = false;
        button.textContent = "Save new password";
        errorBox.textContent = error.message;
        return;
      }

      form.innerHTML = `
        <div>
          <span class="eyebrow">Password updated</span>
          <h2>Password changed</h2>
          <p class="muted">Your password has been changed successfully.</p>
        </div>
        <button class="primary" type="button" id="recoveryContinue">Continue to BillPay</button>
      `;
      $("recoveryContinue").onclick = () => {
        window.location.href = window.location.pathname;
      };
    };
  }

  async function start() {
    if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_PUBLISHABLE_KEY) return;

    window.billpaySupabase = window.supabase.createClient(
      window.SUPABASE_URL,
      window.SUPABASE_PUBLISHABLE_KEY
    );

    // PKCE reset links normally return with ?code=...
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");

    if (code) {
      const { error } = await window.billpaySupabase.auth.exchangeCodeForSession(code);
      if (error) {
        showStatus("This password reset link is invalid or has expired.");
        return;
      }
      window.history.replaceState({}, document.title, window.location.pathname);
      showRecoveryForm();
      return;
    }

    window.billpaySupabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") showRecoveryForm();
    });

    const { data } = await window.billpaySupabase.auth.getSession();
    if (data?.session && window.location.hash.includes("access_token")) {
      showRecoveryForm();
    }

    // Add the Forgot password button to the normal login screen.
    const form = $("loginForm");
    if (!form || $("forgotPasswordBtn")) return;

    const button = document.createElement("button");
    button.type = "button";
    button.id = "forgotPasswordBtn";
    button.className = "secondary";
    button.textContent = "Forgot password?";
    button.style.marginTop = "8px";

    const status = document.createElement("div");
    status.id = "recoveryStatus";
    status.className = "form-error";

    const loginError = $("loginError");
    form.insertBefore(button, loginError);
    form.insertBefore(status, loginError);

    button.onclick = async () => {
      const email = $("loginEmail").value.trim();
      if (!email) {
        status.textContent = "Enter your email address first.";
        $("loginEmail").focus();
        return;
      }

      status.textContent = "Sending password reset email...";

      const redirectTo = window.location.href.split("#")[0].split("?")[0];
      const { error } = await window.billpaySupabase.auth.resetPasswordForEmail(email, {
        redirectTo
      });

      if (error) {
        status.textContent = error.message;
      } else {
        status.textContent = "Password reset email sent. Check your email.";
      }
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
